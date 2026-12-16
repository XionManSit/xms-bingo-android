"""Generate metadata from the verified signed APK; no credentials required."""
import hashlib, json, os, re
from pathlib import Path

root=Path('dist')
apk=root/'XMS-Bingo-V153-release.apk'
cert='2d5838f43914a65b983e7938fd5ac67f023ef6339289d9fe9e151cae1d087c87'
pkg='io.github.xionmansit.twa'
line=(root/'package.txt').read_text().splitlines()[0]
m=re.search(r"name='([^']+)' versionCode='(\d+)' versionName='([^']+)'",line)
assert m and m[1]==pkg and int(m[2])==int(os.environ['XMS_VERSION_CODE']) and m[3]=='1.53.0', 'APK identity mismatch'
sigs=re.findall(r'Signer #\d+ certificate SHA-256 digest:\s*([0-9a-fA-F]+)',(root/'signature.txt').read_text())
assert len(sigs)==1 and sigs[0].lower()==cert, 'Signer mismatch'
size=apk.stat().st_size
assert 0<size<=100*1024*1024 and 0<int(m[2])<=2100000000
with apk.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
metadata={'schema':1,'versionCode':int(m[2]),'versionName':m[3],'packageName':pkg,'certificateSha256':cert,'size':size,'sha256':digest}
(root/'xms-update.json').write_text(json.dumps(metadata,indent=2)+'\n')
print('Verified metadata for versionCode',m[2], 'APK bytes',size)
