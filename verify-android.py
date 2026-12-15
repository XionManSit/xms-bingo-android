from pathlib import Path
import zipfile,sys,json,hashlib
root=Path(__file__).resolve().parent
files=json.loads((root/'web-files.json').read_text())+['firebase-app-compat.js','firebase-auth-compat.js']
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
    names=set(z.namelist())
    for f in files:
        name='assets/public/'+f
        assert name in names,name
        assert hashlib.sha256(z.read(name)).digest()==hashlib.sha256((root/'www'/f).read_bytes()).digest(),f
    assert b'__XMS_EMBEDDED_145__=true' in z.read('assets/public/index.html')
    assert len(z.read('assets/public/xms-art143.js'))>1000000
    config=json.loads(z.read('assets/capacitor.config.json'));assert not config.get('server',{}).get('url')
print('APK verified: all',len(files),'embedded web files, hash equality, no remote server URL.')
