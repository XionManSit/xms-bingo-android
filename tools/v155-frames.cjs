'use strict';
// Android HWUI ring. Keep jank totals independent, even if the ring wraps or a device
// does not offer timestamp or GPU columns. No shell commands reset system counters.
function parse(raw){
 const counts=[/Total frames rendered:\s*(\d+)/,/Janky frames:\s*(\d+)/].map(re=>re.exec(raw));
 const rows=new Map();
 for(const [i,section] of raw.split('---PROFILEDATA---').entries()){
  if(i%2===0)continue;
  const [header,...lines]=section.trim().split(/\r?\n/);
  const fields=header.split(',').map(x=>x.trim());
  for(const line of lines){
   const parts=line.split(',');
   const get=k=>Number(parts[fields.indexOf(k)]);
   const t=get('IntendedVsync'),end=get('FrameCompleted'),gpu=get('GpuCompleted'),swap=get('SwapBuffers');
   if(!(t>0&&end>t&&end-t<60e9))continue;
   rows.set(t,{duration:(end-t)/1e6,gpu:gpu>=swap&&swap>=t&&gpu-t<60e9?(gpu-swap)/1e6:null});
  }
 }
 return {counts:counts.every(Boolean)?counts.map(m=>Number(m[1])):null,rows};
}
function delta(before,after){
 const a=before.counts,b=after.counts;
 const result={};
 if(a&&b&&b[0]>a[0]&&b[1]>=a[1]){
  result.androidFrames=b[0]-a[0];result.androidJanky=b[1]-a[1];
 }
 const since=Math.max(0,...before.rows.keys());
 if(!since)return result;
 const recent=Array.from(after.rows,([t,v])=>t>since?v:null).filter(Boolean);
 function stats(values){
  values.sort((a,b)=>a-b);
  const at=q=>Number(values[Math.ceil(values.length*q)-1].toFixed(2));
  return {count:values.length,p50:at(.5),p95:at(.95),max:at(1)};
 }
 if(recent.length){
  result.hwuiMs=stats(recent.map(r=>r.duration));
  const gaps=recent.map(r=>r.gpu).filter(Number.isFinite);
  if(gaps.length)result.swapToGpuMs=stats(gaps);
 }
 return result;
}
module.exports={parse,delta};
if(require.main===module){
 const assert=require('node:assert/strict');
 const raw=(n,rows)=>'Total frames rendered: '+n+'\nJanky frames: 2\n---PROFILEDATA---\nFlags,IntendedVsync,SwapBuffers,FrameCompleted,GpuCompleted,\n'+rows+'\n---PROFILEDATA---';
 const prior='0,100,50000,70000,80000,';
 const result=delta(parse(raw(8,prior)),parse(raw(10,prior+'\n0,100000000,110000000,120000000,115000000,\n0,200000000,210000000,240000000,9223372036854775807,\n0,250000000,0,0,0,')));
 assert.deepEqual(result,{androidFrames:2,androidJanky:0,hwuiMs:{count:2,p50:20,p95:40,max:40},swapToGpuMs:{count:1,p50:5,p95:5,max:5}});
 assert.deepEqual(delta(parse(''),parse('')),{});assert.deepEqual(delta(parse(raw(8,prior)),parse(raw(2,prior))),{});
 console.log('PASS Android framestats deltas, reused records, incomplete GPU and counter reset');
}
