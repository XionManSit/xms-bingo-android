"""Verify all local QR modules against ReportLab's independent encoder."""
import json
import subprocess
from reportlab.graphics.barcode import qrencoder as qr

program = """
require('./xms-platform145.js');
const {matrix}=require('./xms-qr154.js');
const {prefixes,create}=require('./xms-room133.js');
const result=[];
for(const id of Object.keys(prefixes)){
 for(const code of ['1','012345','246810']){
  const link=XMS145.roomLink('papan',create(id,code));
  result.push([link,matrix(link)]);
 }
}
for(const name of ['Nara','pemain_123','a'.repeat(40)]){
 const value='XMS:player:'+name;result.push([value,matrix(value)]);
}
console.log(JSON.stringify(result));
"""
cases = json.loads(subprocess.check_output(["node", "-e", program]))
assert len(cases) == 66
for url, generated in cases:
    reference = qr.QRCode(4, qr.QRErrorCorrectLevel.L)
    reference.addData(qr.QR8bitByte(url))
    reference.makeImpl(False, 0)
    assert reference.modules == generated, url
print("PASS 3 profile QR matrices and 63 room QR matrices, all 21 prefixes and three sample codes per prefix.")
