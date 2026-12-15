const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const core=require('../xms-139-core.js');
const start=html.indexOf('function xmsSama(a,b)'),end=html.indexOf('async function xmsAdminTerverifikasi()',start);
assert.ok(start>=0&&end>start);
function harness(){
 let uid='alice',calls=[],data={status:'main',step:1},etag='v1',hooks={};
 const context=vm.createContext({window:{XMS139Core:core},xmsUid:()=>uid,xmsRequest:async(method,p,body,headers)=>{
 calls.push({method,p,body,headers});
 if(method==='GET'){if(hooks.get)return hooks.get({data,etag});return {data:JSON.parse(JSON.stringify(data)),etag};}
 if(hooks.put)return hooks.put({body,headers});
 assert.equal(headers['If-Match'],etag);data=body;return {};
 }});
 vm.runInContext(html.slice(start,end),context);
 return {context,calls,hooks,setUid:v=>uid=v,setData:v=>data=v,setTag:v=>etag=v,getData:()=>data};
}
const room='/rooms-papan/TT123456.json';
(async()=>{
 let h=harness();
 assert.equal(await h.context.xmsTransaksi(room,v=>({...v,step:2}),true),true);
 assert.equal(h.getData().step,2);assert.equal(h.calls.length,2);
 h=harness();assert.equal(await h.context.xmsTransaksi(room,()=>undefined,true),false);assert.equal(h.calls.length,1);
 h=harness();h.setTag(null);await assert.rejects(h.context.xmsTransaksi(room,v=>v,true),/ETag/);assert.equal(h.calls.length,1);
 h=harness();let attempt=0;h.hooks.put=({body,headers})=>{if(++attempt===1){h.setData({status:'main',step:3});h.setTag('v2');throw Object.assign(Error('conflict'),{status:412});}assert.equal(headers['If-Match'],'v2');assert.equal(body.step,4);return {};};
 assert.equal(await h.context.xmsTransaksi(room,v=>({...v,step:v.step+1}),true),true);assert.equal(h.calls.length,4);
 h=harness();h.hooks.put=()=>{throw Object.assign(Error('conflict'),{status:412});};await assert.rejects(h.context.xmsTransaksi(room,v=>v,false),/conflict/);assert.equal(h.calls.length,2);
 h=harness();h.hooks.get=v=>{h.setUid('bob');return v;};await assert.rejects(h.context.xmsTransaksi(room,v=>v,true),/Sesi berubah/);assert.equal(h.calls.length,1);
 h=harness();await assert.rejects(h.context.xmsTransaksi(room,v=>{h.setUid('bob');return v;},true),/Sesi berubah/);assert.equal(h.calls.length,1);
 h=harness();h.hooks.put=()=>{h.setUid('bob');throw Object.assign(Error('conflict'),{status:412});};await assert.rejects(h.context.xmsTransaksi(room,v=>v,true),/Sesi berubah/);assert.equal(h.calls.length,2);
 h=harness();h.hooks.put=()=>{h.setUid('bob');return {};};await assert.rejects(h.context.xmsTransaksi(room,v=>v,true),/Sesi berubah/);assert.equal(h.calls.length,2);
 h=harness();await assert.rejects(h.context.xmsPatchRoom(room,{status:'main',step:0},{step:2},[]),/Data room berubah/);assert.equal(h.calls.length,1);
 h=harness();h.setData({status:'main',step:1,reaksi:{a:1}});assert.equal(await h.context.xmsPatchRoom(room,{status:'main',step:1},{step:2},['reaksi']),true);assert.equal(h.getData().reaksi.a,1);
 h=harness();h.setData(null);await assert.rejects(h.context.xmsPatchRoom(room,{status:'main',step:1},{step:2},[]),/Room sudah ditutup/);assert.equal(h.calls.length,1);
 console.log('PASS 12 room transaction scenarios: ETag conflicts, stale snapshots, closed room, session isolation and reaction preservation (mocked REST, not full multiplayer).');
})().catch(e=>{console.error(e);process.exitCode=1});
