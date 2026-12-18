'use strict';
// SurfaceFlinger TimeStats is only enabled for a spin sample on a disposable AVD.
// Keep measurements for the test package, never raw dumps or foreign layer names.
const {execFileSync}=require('node:child_process');
const pkg='io.github.xionmansit.twa.test';
function parse(raw){
 const rows=[];
 for(const layer of raw.split(/(?:^|\n)\s*layerName\s*=\s*/).slice(1)){
  if(!layer.split('\n',1)[0].includes(pkg))continue;
  const fps=Number(/averageFPS\s*=\s*([\d.]+)/i.exec(layer)?.[1]);
  const count=Number(/totalFrames\s*=\s*(\d+)/i.exec(layer)?.[1]);
  if(!Number.isFinite(count)||count<2)continue;
  const row={frames:count};
  if(Number.isFinite(fps)&&fps>0)row.averageFPS=fps;
  const hist=layer.match(/presentToPresent histogram is as below:\s*([^\r\n]+)/i)?.[1]||'';
  const buckets=Array.from(hist.matchAll(/(\d+)ms=(\d+)/g),m=>[Number(m[1]),Number(m[2])]);
  const total=buckets.reduce((sum,[,n])=>sum+n,0);
  if(total){
   const at=q=>{let position=Math.ceil(total*q);for(const [ms,n] of buckets)if((position-=n)<=0)return ms;};
   row.samples=total;row.p50bucketMs=at(.5);row.p95bucketMs=at(.95);
  }
  rows.push(row);
 }
 return rows.sort((a,b)=>b.frames-a.frames);
}
function stats(...flags){
 return execFileSync('adb',['shell','dumpsys','SurfaceFlinger','--timestats',...flags],
  {encoding:'utf8',maxBuffer:8*1024*1024,timeout:4000,stdio:['ignore','pipe','pipe']});
}
function begin(){
 try{stats('-clear','-enable');return true;}catch{return false;}
}
function end(started){
 if(!started)return [];
 try{return parse(stats('-dump'));}catch{return [];}
 finally{try{stats('-disable');}catch{}}
}
module.exports={begin,end,parse};
if(require.main===module){
 const assert=require('node:assert/strict');
 const row='layerName = '+pkg+'/MainActivity#100\ntotalFrames = 21\naverageFPS = 35.5\npresentToPresent histogram is as below:\n 0ms=0 16ms=13 33ms=6 40ms=1\n';
 assert.deepEqual(parse(row.replace(pkg,'other')+row),[{frames:21,averageFPS:35.5,samples:20,p50bucketMs:16,p95bucketMs:33}]);
 assert.deepEqual(parse('empty'),[]);
 console.log('PASS compositor histograms, filtering and unavailable counters');
}
