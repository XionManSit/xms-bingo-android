from pathlib import Path
import json,os,re,shutil,xml.etree.ElementTree as ET
from PIL import Image
base=Path(__file__).resolve().parent
app=base/'android/app'; g=app/'build.gradle'; s=g.read_text()
release=json.loads((base/'.xms-release.json').read_text())
name=release['versionName']
assert re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+',name)
code=int(os.environ.get('XMS_VERSION_CODE',str(release['versionCode'])))
assert 1<=code<=2100000000
s,n=re.subn(r'versionCode\s+\d+',f'versionCode {code}',s,count=1);assert n==1
s,n=re.subn(r'versionName\s+"[^"]+"',f'versionName "{name}"',s,count=1);assert n==1
# Optional signing from environment only, no passwords in source files.
if 'XMS_KEYSTORE' in os.environ:
    s=s.replace('android {','android {\n    signingConfigs {\n        release {\n            storeFile file(System.getenv("XMS_KEYSTORE"))\n            storePassword System.getenv("XMS_STORE_PASSWORD")\n            keyAlias System.getenv("XMS_KEY_ALIAS")\n            keyPassword System.getenv("XMS_KEY_PASSWORD")\n        }\n    }',1)
    s,n=re.subn(r'(buildTypes\s*\{\s*release\s*\{)',r'\1\n            signingConfig signingConfigs.release',s,count=1);assert n==1
else:
    # Debug uses a different package so the old signed TWA is not overwritten.
    s,n=re.subn(r'(buildTypes\s*\{)',r'\1\n        debug { applicationIdSuffix ".test" }',s,count=1);assert n==1
assert 'io.github.xionmansit.twa' in s;g.write_text(s)
java=app/'src/main/java/io/github/xionmansit/twa';assert java.is_dir()
for f in ['MainActivity','XmsNativePlugin','XmsUpdaterPlugin','XmsUpdatePolicy','XmsUpdateProvider']:shutil.copyfile(base/(f+'.java.template'),java/(f+'.java'))
res=app/'src/main/res'; icon=Image.open(base/'icon-512.png').convert('RGBA')
for f in res.glob('mipmap-*/*.png'):
    if f.stem not in ['ic_launcher','ic_launcher_round','ic_launcher_foreground','ic_launcher_background']:continue
    size=Image.open(f).size
    if f.stem=='ic_launcher_foreground':
        canvas=Image.new('RGBA',size,(0,0,0,0));w=int(min(size)*.64);pic=icon.resize((w,w),Image.Resampling.LANCZOS);canvas.alpha_composite(pic,((size[0]-w)//2,(size[1]-w)//2));canvas.save(f)
    elif f.stem=='ic_launcher_background':Image.new('RGBA',size,'#0b1120').save(f)
    else:icon.resize(size,Image.Resampling.LANCZOS).save(f)
for f in res.glob('drawable*/splash.png'):
    size=Image.open(f).size; canvas=Image.new('RGBA',(128,128)); pix=canvas.load()
    for y in range(128):
        for x in range(128):
            q=max(0.,1.-((x-64)**2+(y-64)**2)**.5/75)**2;pix[x,y]=(int(9+61*q),int(14+32*q),int(30+82*q),255)
    canvas=canvas.resize(size,Image.Resampling.BILINEAR);w=min(int(min(size)*.28),512);pic=icon.resize((w,w),Image.Resampling.LANCZOS);canvas.alpha_composite(pic,((size[0]-w)//2,(size[1]-w)//2));canvas.save(f)
if 'XMS_KEYSTORE' not in os.environ:
    strings=res/'values/strings.xml'; st=ET.parse(strings);
    for item in st.getroot().findall('string'):
        if item.get('name') in ['app_name','title_activity_main']:item.text='XMS Bingo Uji'
    st.write(strings,encoding='utf-8',xml_declaration=True)
manifest=app/'src/main/AndroidManifest.xml';ET.register_namespace('android','http://schemas.android.com/apk/res/android');a='{http://schemas.android.com/apk/res/android}';tree=ET.parse(manifest);r=tree.getroot();application=r.find('application');application.set(a+'hardwareAccelerated','true');application.set(a+'usesCleartextTraffic','false')
# No automatic backup of tokens or local session data to Android cloud backup.
application.set(a+'allowBackup','false')
activity=next(v for v in application.findall('activity') if v.get(a+'name','').endswith('MainActivity'));activity.set(a+'screenOrientation','unspecified')
for perm in ['android.permission.INTERNET','android.permission.VIBRATE']:
    if not any(x.get(a+'name')==perm for x in r.findall('uses-permission')):ET.SubElement(r,'uses-permission',{a+'name':perm})
# Direct-distribution build only. Google Play requires a separate build without self-update.
if 'XMS_KEYSTORE' in os.environ:
    perm='android.permission.REQUEST_INSTALL_PACKAGES'
    if not any(x.get(a+'name')==perm for x in r.findall('uses-permission')): ET.SubElement(r,'uses-permission',{a+'name':perm})
provider=ET.SubElement(application,'provider',{a+'name':'io.github.xionmansit.twa.XmsUpdateProvider',a+'authorities':'${applicationId}.xmsupdates',a+'exported':'false',a+'grantUriPermissions':'true'})
ET.SubElement(provider,'meta-data',{a+'name':'android.support.FILE_PROVIDER_PATHS',a+'resource':'@xml/xms_update_paths'})
(res/'xml').mkdir(exist_ok=True)
(res/'xml/xms_update_paths.xml').write_text('<?xml version="1.0" encoding="utf-8"?><paths xmlns:android="http://schemas.android.com/apk/res/android"><cache-path name="verified_updates" path="xms-updates/" /></paths>')
tree.write(manifest,encoding='utf-8',xml_declaration=True)
print('Configured Android app, versionCode',code)
