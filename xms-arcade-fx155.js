/* One surface per game. No animation loop outside a short burst. */
window.XMSArcadeFX=function(v,g){
 const [voice,melody,base]={
  dragon:['sine',[1,1.125,1.25,1.5,1.68,1.25,1.5,2],146.83],
  pharaoh:['triangle',[1,1.06,1.33,1.26,1.5,1.06,1.33,1],164.81],
  golden:['triangle',[1,1.25,1.5,2,1.875,1.5,1.25,1.5],196],
  double:['sine',[2,1.25,1.5,1.68,2,1.5,1.25,2.5],261.63],
  mega:['sine',[1,1.5,2,2.25,2.5,3,2,1.5],110]
 }[g.id];
 const bonusNotes={
  dragon:[1,1.5,2,2.25,1.875,1.5,1.25,2],pharaoh:[1,1.067,1.26,1.067,1.5,1.26,1.875,2],
  golden:[1,1.25,1.5,1.875,2,2.5,3,2],double:[2.5,3,2.24,2,1.5,2,2.25,3],
  mega:[.5,1.5,2.25,1,3,1.875,1.5,3.75]
 }[g.id];
 let audio,raf=0,drift=0,beat=0;
 // A closed AudioContext may never fire onended for voices scheduled in the future.
 const releases=new Set();
 function releaseAfter(o,a,last){
  const release=()=>{
   if(!releases.delete(release))return;
   o.onended=null;o.disconnect();a.disconnect();last?.();
  };
  releases.add(release);o.onended=release;
 }
 function initAudio(){
  if(document.hidden||!window.AudioContext||!v.open)return false;
  const playMusic=volume('music',0)>0&&localStorage.getItem('xms_musik')!=='OFF';
  if(!playMusic&&!effectVolume())return false;
  try{
   audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});
   if(!musicTimer&&playMusic)musicTimer=setInterval(music,540);
   return true;
  }catch{return false;}
 }
 function tone(freq,end,len,gain,wave='sine',delay=0){
  if(!audio||!gain||document.hidden)return;
  const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+delay;
  o.type=wave;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+len);
  a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+.009);
  a.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(a);a.connect(audio.destination);releaseAfter(o,a);o.start(t);o.stop(t+len+.01);
 }
 function effectVolume(){return localStorage.getItem('xms_suara')==='OFF'?0:volume('fx',60);}
 function signal(bonus){
  const gain=effectVolume();
  if(!initAudio())return;
  beat=0;
  if(!gain)return;
  const tune=bonus?bonusNotes.slice(0,5):melody.slice(0,3).reverse();
  tune.forEach((ratio,i)=>{
   const f=base*ratio;
   if(g.id==='dragon')tone(i%2?110:f*2.73,i%2?37:f*2.64,i%2?.26:1.06,.12*gain,'sine',i*.145);
   if(g.id==='pharaoh')tone(i%2?310:166,i%2?89:55,.23,.12*gain,'triangle',i*.16);
   if(g.id==='golden')for(const r of [1,1.5,2])tone(r*f,r*f,.83,.046*gain,'triangle',i*.133);
   if(g.id==='double')tone(f*2,f*2.01,.75,.092*gain,'sine',i*.117);
   if(g.id==='mega')tone(f*.5,f*2,.72,.079*gain,'sine',i*.092);
  });
 }
 function tap(e){
  if(!e.target.closest('button')||!initAudio())return;
  tone(base*2.51,base*1.26,.08,effectVolume()*.064,voice);
 }
 function volume(key,n){return Math.min(1,Math.max(0,Number(localStorage.getItem('slot155.'+key)??n)/100));}
 function music(){
  if(!audio||document.hidden||localStorage.getItem('xms_musik')==='OFF')return;
  const level=volume('music',0);
  if(!level){clearInterval(musicTimer);musicTimer=null;return;}
  const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime;
  const bonus=v.dataset.world==='bonus',n=beat++%8;
  o.type=bonus?(voice==='sine'?'triangle':'sine'):voice;
  o.frequency.value=base*(bonus?bonusNotes[n]:melody[n]);
  if(bonus&&quality()!=='eco')tone(base*.5,base*.5,.43,.025*level,'sine');o.connect(a);a.connect(audio.destination);
  a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.07*level+.0001,t+.08);
  a.gain.exponentialRampToValueAtTime(.0001,t+.5);releaseAfter(o,a);o.start(t);o.stop(t+.52);
 }
 let musicTimer;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),sky=document.createElement('div');
 sky.className='a-sky';sky.style.backgroundImage='url(arc-'+g.id+'-sky.webp)';
 v.style.setProperty('--natural','url(arc-'+g.id+'-natural.webp)');
 v.style.setProperty('--sheet','url(arc-'+g.id+'.webp)');
 canvas.setAttribute('aria-hidden','true');const bg=document.createElement('div');bg.className='a-bg';bg.append(sky);v.prepend(bg);v.append(canvas);
 // Some Android WebViews resolve cqmin to zero in a dialog. Measure one
 // cell when the board resizes, keeping the entire atlas square per tile.
 const board=v.querySelector('.a-board');
 const layers=Array.from(v.querySelectorAll('.a-column'));
 const champion=document.createElement('div');champion.className='a-champion';champion.setAttribute('aria-hidden','true');v.append(champion);
 function scale(){
  const cell=board.querySelector('.a-cell');
  if(!v.open||!cell)return;
  const edge=Math.min(cell.clientWidth,cell.clientHeight);
  if(edge>4)board.style.setProperty('--a-side',(edge-2)+'px');
 }
 const observer=window.ResizeObserver?new ResizeObserver(scale):null;
 observer?.observe(board);window.addEventListener('resize',scale);
 // One brief sample per user-initiated round. Avoid keeping an idle RAF or
 // polling device information when the game is in the background.
 let limited=false,lowMemory=false,stressed=false,sample=0,slow=0,fast=0,hold=0,probeAt=-Infinity;
 const auto=()=>!localStorage.getItem('xms_motion144')||localStorage.getItem('xms_motion144')==='auto';
 function quality(){
  if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return 'off';
  if(localStorage.getItem('slot155.battery')==='on'||stressed||auto()&&(limited||lowMemory))return 'eco';
  return window.XMS144?.mode()||'balanced';
 }
 function apply(){
  const m=quality();
  if(v.dataset.detail!==m)v.dataset.detail=m;
 }
 function power(){
  if(!v.open||document.hidden||performance.now()-probeAt<30000)return;
  probeAt=performance.now();
  const native=window.Capacitor?.Plugins?.XmsNative;
  if(typeof native?.resourcePressure!=='function')return;
  native.resourcePressure().then(r=>{
   if(!v.open)return;
   lowMemory=r.lowMemory===true;
   stressed=r.saver===true||r.hot===true||r.lowBattery===true;
   apply();
  }).catch(()=>{});
 }
 function sampleRound(){
  power();apply();
  if(sample||!auto()||quality()==='off'||lowMemory||stressed)return;
  let start=0,last=0,frames=0;
  const frame=t=>{
   sample=0;
   if(!v.open||document.hidden||!auto())return;
   if(!last)start=t;
   else frames++;
   last=t;
   if(frames<24&&t-start<1100){sample=requestAnimationFrame(frame);return;}
   if(!frames)return;
   const avg=(t-start)/frames;
   slow=avg>27?slow+1:0;fast=avg<19?fast+1:0;
   if(slow>=2){limited=true;hold=t+30000;}
   else if(fast>=5&&t>=hold)limited=false;
   apply();
  };
  sample=requestAnimationFrame(frame);
 }
 power();apply();
 const scene=XMSWorld155(v,g,sky,quality,signal);
 v.addEventListener('click',tap,true);
 scene.entering(board);
 function pause(){
  scene.skip();
  clearInterval(musicTimer);musicTimer=null;
  cancelAnimationFrame(sample);sample=0;
  cancelAnimationFrame(raf);raf=0;cancelAnimationFrame(drift);drift=0;
  v.getAnimations({subtree:true}).forEach(a=>a.cancel());
  ctx?.clearRect(0,0,canvas.width,canvas.height);
  for(const release of releases)release();
  audio?.close().catch(()=>{});audio=null;
 }
 function turn(){if(document.hidden)pause();else if(v.open)initAudio();}
 function pan(e){
  if(drift||!['balanced','ultra'].includes(quality()))return;
  drift=requestAnimationFrame(()=>{
   drift=0;sky.style.transform='translate3d('+((.5-e.clientX/innerWidth)*18)+'px,'+((.5-e.clientY/innerHeight)*10)+'px,0)';
  });
 }
 function chime(i,done){
  try{
   const prefs=JSON.parse(localStorage.getItem('xms_android137')||'{}');
   if(localStorage.getItem("slot155.haptic")!=="off"&&prefs.vibration!==false&&quality()!=='eco')navigator.vibrate?.(done?[24,60,46]:10);
   if(!initAudio()||!effectVolume())return;
   const level=volume('fx',60);if(!level)return;
   const pan=audio.createStereoPanner();pan.pan.value=i/(g.cols-1)*1.6-.8;pan.connect(audio.destination);
   const notes=done?melody.slice(0,({'Super Win':8,'Mega Win':7,'Big Win':6}[v.dataset.tier]||4)).map(x=>x*base*2):[base*melody[i]];
   if(['pharaoh','dragon'].includes(g.id))notes.push(81);
   if(g.id==='dragon')notes.unshift(base*2.73);
   if(g.id==='double')notes.push(base*4.02);
   let remaining=notes.length;
   notes.forEach((freq,n)=>{
    const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+n*.084;
    o.frequency.value=freq;o.type=voice;
    if(freq===81)o.frequency.exponentialRampToValueAtTime(32,t+.16);
    if(g.id==='mega')o.frequency.exponentialRampToValueAtTime(freq*1.5,t+.24);o.connect(a);a.connect(pan);
    a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.1*level,t+.009);
    a.gain.exponentialRampToValueAtTime(.0001,t+(done?.53:.18));
    releaseAfter(o,a,()=>{if(--remaining===0)pan.disconnect();});
    o.start(t);o.stop(t+.56);
   });
  }catch{}
 }
 function burst(i,win,m){
  if(!ctx||m==='eco'||m==='off')return;
  cancelAnimationFrame(raf);
  if(!v.clientWidth||!v.clientHeight)return;
  const width=Math.min(v.clientWidth,m==='ultra'?1280:560),height=Math.round(v.clientHeight*width/v.clientWidth);
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const rect=win?null:layers[i].getBoundingClientRect();
  const x=win?width/2:(rect.left+rect.width/2)*width/v.clientWidth;
  const amount=(win?({'Super Win':96,'Mega Win':75,'Big Win':52}[v.dataset.tier]||26):7)*(m==='ultra'?2:.5);
  const particles=Array.from({length:amount},(_,j)=>({dx:(Math.random()-.5)*width*(win?1.45:.23),dy:(Math.random()+.08)*height*(win?1.55:.54),color:[g.color,'#ffd879','#fff'][j%3]}));
  let t0=performance.now(),last=-100;
  const tick=t=>{
   const f=Math.max(0,(t-t0)/(win?1170:325));
   if(f>=1||document.hidden){ctx.clearRect(0,0,width,height);return;}
   raf=requestAnimationFrame(tick);if(t-last<(m==='ultra'?15:30))return;last=t;
   ctx.clearRect(0,0,width,height);ctx.globalAlpha=1-f;
   for(const p of particles){
    const px=x+p.dx*f,py=height*(.54+f*f)-p.dy*f;
    ctx.fillStyle=p.color;
    if(g.id==='mega'||g.id==='double'){
     ctx.beginPath();ctx.arc(px,py,g.id==='double'?4:1+f*3,0,Math.PI*2);ctx.fill();
    }else if(g.id==='pharaoh'){
     ctx.beginPath();ctx.moveTo(px,py-5);ctx.lineTo(px+4,py+3);ctx.lineTo(px-4,py+3);ctx.fill();
    }else if(g.id==='dragon'){
     ctx.fillStyle=f>.53?'#fa5720':'#ffcc58';ctx.fillRect(px,py,3,14*(1-f));
    }else ctx.fillRect(px,py,2+f*2,4);
   }
  };
  raf=requestAnimationFrame(tick);
 }
 v.addEventListener('pointermove',pan);document.addEventListener('visibilitychange',turn);
 return {
  scale,world:scene.world,cross:scene.cross,leave:()=>scene.entering(board,true),initAudio,
  quiet(){if(audio)pause();initAudio();},
  animate(b,n){
   const m=quality();if(m==='off')return;
   if(m==='eco'){b.animate([{transform:'translateY(-3px)'},{transform:'none'}],{duration:120});return;}
   for(const glyph of b.querySelectorAll('i'))glyph.animate([{transform:'translateY('+(-86*n)+'%) scale(.85)'},{transform:'translateY(6%)',offset:.76},{transform:'none'}],{duration:m==='eco'?95:220,easing:'ease-out'});
  },
  skip(){pause();apply();},
  reveal(check){
   const wild=v.querySelectorAll('.a-cell:not(.inactive)[data-special="Wild"] i');
   const scatter=v.querySelectorAll('.a-cell:not(.inactive)[data-special="Scatter"] i');
   const modes={dragon:1,pharaoh:2,golden:3,double:4,mega:5},theme=modes[g.id];
   const q=quality(),motion=q==='ultra'||q==='balanced';
   if(motion){
    const poses=[null,'rotate(-32deg) scale(1.11)','rotateY(130deg)','translateY(-17%) rotate(-9deg)','rotate(90deg) scale(.78)','rotate(210deg) scale(1.06)'];
    for(const icon of wild)icon.animate([{transform:'scale(.7)'},{transform:poses[theme]},{transform:'none'}],{delay:225,duration:370+theme*38,easing:'ease-out'});
    for(const icon of scatter)icon.animate([{transform:'rotateY(95deg)'},{transform:'rotateY(0) translateY(-7%)'},{transform:'none'}],{delay:225,duration:480+theme*48,easing:'ease-out'});
    for(const icon of Array.from(v.querySelectorAll('.special:not(.inactive) i')).slice(0,q==='ultra'?15:3)){
     if(q==='balanced'){icon.animate([{opacity:.73},{opacity:1},{opacity:.92},{opacity:1}],{duration:420,delay:240});continue;}
     icon.animate([{filter:'none'},{filter:'brightness(1.55) drop-shadow(0 0 4px #ffd976)'},{filter:'none'}],{duration:420,delay:240});
    }
    scene.celebrate(check.tier);
    const tier=check.tier;
    const stage=v.querySelector('.a-stage');
    if(tier&&tier!=='Normal Win'){
     const world=v.querySelector('.a-sky');
     const crown=v.querySelector('.a-champion');
     if(tier==='Super Win'&&q==='ultra')world.animate([{scale:1},{scale:1.18,filter:'brightness(1.8)'},{scale:1}],{duration:1560});
     if(tier==='Mega Win'||tier==='Super Win'){
      const angles=[0,-22,10,-8,12,38];
      crown.animate([{opacity:0,transform:'scale(.45)'},{opacity:.93,transform:'rotate('+angles[theme]+'deg) scale(1.14)'},{opacity:0,transform:'translateY(-38%) scale(1)'}],{duration:1360});
     }
     if(q==='ultra')stage.animate([{filter:'none'},{filter:'drop-shadow(0 0 14px '+g.color+')'},{filter:'none'}],{duration:tier==='Big Win'?700:1250});
    }
   }
   const gain=volume('fx',60);
   if(!audio||!gain||localStorage.getItem('xms_suara')==='OFF')return;
   // One accent per type on active lines. No voices for decorative tiles.
   for(const [nodes,tone,shape,start] of [[wild,base*3,'triangle',.08],[scatter,base*4,'sine',.27]]){
    if(!nodes.length)continue;
    const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+start;
    o.type=shape;o.frequency.setValueAtTime(tone,t);
    o.frequency.exponentialRampToValueAtTime(tone*(shape==='sine'?1.5:.5),t+.234);
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.07*gain,t+.02);
    a.gain.exponentialRampToValueAtTime(.0001,t+.365);
    o.connect(a);a.connect(audio.destination);releaseAfter(o,a);o.start(t);o.stop(t+.38);
   }
  },
  move(i,done){
   if(i===0&&!done)sampleRound();
   if(!document.hidden)chime(i,done);
   const m=quality();if(m==='off')return;
   burst(i,done,m);
   if(done&&m!=='eco')v.querySelector('.a-board').animate([{transform:'scale(.92)'},{transform:'scale(1.02)',offset:.6},{transform:'none'}],{duration:520});
   if(m!=='eco')v.style.setProperty('--lit',((i+.5)*100/g.cols)+'%');
  },
  stop(){v.removeEventListener('pointermove',pan);v.removeEventListener('click',tap,true);clearInterval(musicTimer);observer?.disconnect();window.removeEventListener('resize',scale);pause();document.removeEventListener('visibilitychange',turn);}
 };
};
