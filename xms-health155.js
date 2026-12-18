// Bounded, on-device diagnostics. No messages, URLs, account IDs or request bodies.
(function(w){
'use strict';
const pages=['index','landing','bingo75','multi','papan','admin'];
const classes=['Error','TypeError','RangeError','ReferenceError','SyntaxError','AbortError','NetworkError'];
const framePattern=/\/(xms-[a-z0-9-]+\.js|(?:index|landing|papan|bingo75|multi|admin)\.html)(?:\?v=\d+)?:(\d+):(\d+)\)?$/i;
const key='xms155.local.errors';
function trace(error){
 const frames=[];
 for(const line of String(error?.stack||'').split('\n').slice(1,10)){
  const hit=framePattern.exec(line.trim());
  if(!hit)continue;
  const bundled=Array.from(document.scripts).some(s=>s.src.split('?')[0].endsWith('/'+hit[1]));
  if(bundled||pages.includes(hit[1].replace('.html','')))frames.push(hit.slice(1).join(':'));
  if(frames.length===4)break;
 }
 return frames;
}
function read(){
 try{const arr=JSON.parse(localStorage.getItem(key));return Array.isArray(arr)?arr.slice(-12):[];}catch{return [];}
}
let last=0;
function record(err){
 try{
  const now=Date.now();
  if(now-last<15000)return;
  last=now;
  const page=document.documentElement.dataset.ui;
  const android=/Android (\d{1,2})/.exec(navigator.userAgent);
  const data={time:now,version:window.XMS_BUILD?.versionName||window.parent.XMS_BUILD?.versionName,android:android?+android[1]:null,
   page:pages.includes(page)?page:'unknown',online:navigator.onLine,
   kind:classes.includes(err?.name)?err.name:'Unknown',
   memoryMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null,
   device:(navigator.hardwareConcurrency||4)<=2?'low':(navigator.hardwareConcurrency||4)<=6?'medium':'high',
   frames:trace(err)};
  const rows=read();rows.push(data);localStorage.setItem(key,JSON.stringify(rows.slice(-12)));
 }catch{}
}
w.addEventListener('error',e=>record(e.error));
w.addEventListener('unhandledrejection',e=>record(e.reason));
if(w!==w.top)return;
const metrics={};
function measure(channel,start,reads,writes,bytes){
 if(!['rtdb','slot'].includes(channel))return;
 const m=metrics[channel]??={requests:0,reads:0,writes:0,bodyBytes:0,totalMs:0};
 m.requests++;m.reads+=reads;m.writes+=writes;m.bodyBytes+=bytes;m.totalMs+=Math.round(performance.now()-start);
}
w.XMSHealth={measure,snapshot:()=>JSON.parse(JSON.stringify(metrics))};
document.addEventListener('DOMContentLoaded',()=>{
 const menu=document.getElementById('popupMenuShell');
 if(!menu||!w.XMS155)return;
 const {button,dialog,el}=w.XMS155;
 menu.append(button('Diagnostik lokal',()=>{
  const {body}=dialog('Diagnostik perangkat');
  body.append(el('p','','Hanya di perangkat ini. Jumlah permintaan sukses sejak aplikasi dibuka, tanpa data akun.'));
  for(const [name,m] of Object.entries(metrics)){
   body.append(el('p','',name+' · '+m.requests+' permintaan · '+m.bodyBytes+' byte · rata-rata '+Math.round(m.totalMs/m.requests)+' ms'));
  }
  const out=el('div');
  for(const r of read())out.append(el('p','',new Date(r.time).toLocaleString('id-ID')+' · '+r.page+' · '+r.kind+' · '+r.frames.join(' / ')));
  body.append(out,button('Hapus catatan lokal',()=>{localStorage.removeItem(key);out.replaceChildren();}));
 }));
});
})(window);
