// Summarize only continuous, completed runs. Do not merge disjoint intervals.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
function stats(x){
 const a=x.filter(Number.isFinite).sort((a,b)=>a-b);
 if(!a.length)return null;
 return {n:a.length,min:a[0],median:a[Math.ceil(.5*a.length)-1],p95:a[Math.ceil(.95*a.length)-1],
  max:a.at(-1),mean:+(a.reduce((s,x)=>s+x,0)/a.length).toFixed(3)};
}
function summarize(raw,type,minutes){
 assert(['node','web','android'].includes(type)&&[30,60,180,1440].includes(minutes));
 const lines=raw.trim().split(/\r?\n/);
 if(type==='android'){
  assert(lines.includes('PASS Android 180 minutes, every confirmed spin once, foreground and cleanup'));
  assert.equal(minutes,180);
 }else assert(lines.every(l=>l.startsWith('{')));
 const rows=lines.filter(l=>l.startsWith('{')).map(x=>JSON.parse(x));
 assert(rows.length>0);
 const end=rows.at(-1);
 assert(end.complete===true&&end.elapsed>=minutes*60,'Incomplete duration');
 const report={type,minutes,seconds:end.elapsed,samples:rows.length};
 rows.forEach((r,i)=>{
  const prev=rows[i-1];
  assert.equal(r.complete,i===rows.length-1);
  assert(Number.isInteger(r.elapsed)&&r.elapsed>(prev?.elapsed||0));
  if(type==='node'){
   assert(r.count>(prev?.count||0)&&r.drawsPerGame*5===r.count*100);
   assert(r.peak>=r.memory.rss&&r.peak>=(prev?.peak||0)&&r.meanRss>0&&r.rounds>=(prev?.rounds||0));
   return;
  }
  assert.equal(r.cycle,i+1);
  assert.equal(r.mode,(type==='web'?['eco','balanced','auto']:['eco','auto','balanced'])[i%3]);
  if(type==='web'){
   assert(r.plays===50&&r.spins===50*(i+1)&&r.minPositions>=3&&r.n>0&&r.p95>=r.p50&&r.max>=r.p95);
   return;
  }
  assert.equal(r.game,['dragon','pharaoh','golden','double','mega'][i%5]);
  assert.equal(r.total,(i+1)*12);
  assert.equal(r.batches.length,3);
  r.batches.forEach((b,n)=>{
   assert.equal(b.seq,i*12+4*(n+1));assert(b.minPositions>=3&&b.rafP95>=b.rafP50&&b.rafMax>=b.rafP95);
  });
  assert(r.pssKiB>0);
 });
 if(type==='node'){
  Object.assign(report,{moves:end.count,rounds:end.rounds,draws:end.drawsPerGame*5,peak:end.peak,meanRss:end.meanRss,
   maxSearch:end.maxSearch,rssSamples:stats(rows.map(s=>s.memory.rss)),heap:stats(rows.map(s=>s.memory.heapUsed))});
 }else{
  report.spins=end.spins||end.total;
  const fields=['listeners','nodes','heap',...(type==='web'?['minPositions','p95','max']:['pssKiB','rssKiB','appCpu'])];
  for(const k of fields)report[k]=stats(rows.map(s=>s[k]));
  if(type==='android'){
   assert(rows.length>=15);
   const recorded=rows.filter(r=>Number.isFinite(r.android.androidFrames)&&Number.isFinite(r.android.androidJanky));
   report.hwui={samples:recorded.length,frames:recorded.reduce((s,r)=>s+r.android.androidFrames,0),
    janky:recorded.reduce((s,r)=>s+r.android.androidJanky,0)};
   for(const mode of ['eco','auto','balanced']){
    const visits=rows.filter(s=>s.mode===mode);
    report[mode]={visits:visits.length,
     presentedFPS:stats(visits.map(v=>v.presented[0]?.averageFPS)),
     intervalP95:stats(visits.flatMap(v=>v.batches.map(b=>b.rafP95))),
     gpuP95:stats(visits.map(v=>v.android.swapToGpuMs?.p95))};
   }
  }
 }
 return report;
}
module.exports={summarize};
if(require.main===module){
 const [type,minutes,file]=process.argv.slice(2);
 if(type==='--test'){
  const raw=fs.readFileSync('evidence/v155-soak-r22-180m.jsonl','utf8');
  assert.equal(summarize(raw,'node',180).moves,10788);
  assert.throws(()=>summarize(raw,'node',1440));
  assert.throws(()=>summarize(raw.trim().split('\n').slice(0,-1).join('\n'),'node',180));
  assert.throws(()=>summarize(raw+raw,'node',180));
  assert.throws(()=>summarize(raw,'android',180));
  console.log('PASS complete Node sample, incomplete, truncated, concatenated and wrong-platform evidence');
 }else{
  const raw=fs.readFileSync(file,'utf8');
  console.log(JSON.stringify(summarize(raw,type,Number(minutes)),null,2));
 }
}
