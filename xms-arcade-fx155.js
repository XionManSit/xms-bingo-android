/* One surface per game. No animation loop outside a short burst. */
window.XMSArcadeFX=function(v,g){
 const [voice,melody,base]={
  dragon:['sine',[1,1.125,1.25,1.5,1.68,1.25,1.5,2],146.83],
  pharaoh:['triangle',[1,1.06,1.33,1.26,1.5,1.06,1.33,1],164.81],
  golden:['triangle',[1,1.25,1.5,2,1.875,1.5,1.25,1.5],196],
  double:['sine',[2,1.25,1.5,1.68,2,1.5,1.25,2.5],261.63],
  mega:['sine',[1,1.5,2,2.25,2.5,3,2,1.5],110]
 }[g.id];
 let audio,raf=0,drift=0,beat=0;
 function volume(key,n){return Math.min(1,Math.max(0,Number(localStorage.getItem('slot155.'+key)??n)/100));}
 function music(){
  if(!audio||document.hidden||localStorage.getItem('xms_musik')==='OFF'||localStorage.getItem('xms_suara')==='OFF')return;
  const level=volume('music',0);
  if(!level)return;
  const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime;
  o.type=voice;o.frequency.value=base*melody[beat++%8];o.connect(a);a.connect(audio.destination);
  a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.07*level+.0001,t+.08);
  a.gain.exponentialRampToValueAtTime(.0001,t+.5);o.start(t);o.stop(t+.52);
 }
 let musicTimer;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),sky=document.createElement('div');
 sky.className='a-sky';sky.style.backgroundImage='url(arc-'+g.id+'-sky.webp)';
 v.style.setProperty('--sheet','url(arc-'+g.id+'.webp)');
 canvas.setAttribute('aria-hidden','true');const bg=document.createElement('div');bg.className='a-bg';bg.append(sky);v.prepend(bg);v.append(canvas);
 // Some Android WebViews resolve cqmin to zero in a dialog. Measure one
 // cell when the board resizes, keeping the entire atlas square per tile.
 const board=v.querySelector('.a-board');
 function scale(){
  const cell=board.querySelector('.a-cell');
  if(!v.open||!cell)return;
  const edge=Math.min(cell.clientWidth,cell.clientHeight);
  if(edge>4)board.style.setProperty('--a-side',(edge-2)+'px');
 }
 const observer=window.ResizeObserver?new ResizeObserver(scale):null;
 observer?.observe(board);window.addEventListener('resize',scale);
 function quality(){
  if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return 'off';
  return window.XMS144?.mode()||'balanced';
 }
 function pause(){
  clearInterval(musicTimer);musicTimer=null;
  cancelAnimationFrame(raf);cancelAnimationFrame(drift);drift=0;
  v.getAnimations({subtree:true}).forEach(a=>a.cancel());
  ctx?.clearRect(0,0,canvas.width,canvas.height);
  audio?.close().catch(()=>{});audio=null;
 }
 function turn(){if(document.hidden)pause();}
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
   if(localStorage.getItem('xms_suara')==='OFF'||!window.AudioContext)return;
   audio??=new AudioContext();musicTimer??=setInterval(music,540);if(audio.state==='suspended')audio.resume().catch(()=>{});
   const level=volume('fx',60);if(!level)return;
   const pan=audio.createStereoPanner();pan.pan.value=i/(g.cols-1)*1.6-.8;pan.connect(audio.destination);
   const notes=done?melody.slice(0,({'Super Win':8,'Mega Win':7,'Big Win':6}[v.dataset.tier]||4)).map(x=>x*base*2):[base*melody[i]];
   if(['pharaoh','dragon'].includes(g.id))notes.push(81);
   if(g.id==='dragon')notes.unshift(base*2.73);
   if(g.id==='double')notes.push(base*4.02);
   notes.forEach((freq,n)=>{
    const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+n*.084;
    o.frequency.value=freq;o.type=voice;
    if(freq===81)o.frequency.exponentialRampToValueAtTime(32,t+.16);
    if(g.id==='mega')o.frequency.exponentialRampToValueAtTime(freq*1.5,t+.24);o.connect(a);a.connect(pan);
    a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(.1*level,t+.009);
    a.gain.exponentialRampToValueAtTime(.0001,t+(done?.53:.18));
    o.start(t);o.stop(t+.56);
   });
  }catch{}
 }
 function burst(i,win,m){
  if(!ctx||m==='eco')return;
  cancelAnimationFrame(raf);
  const width=canvas.width=Math.min(v.clientWidth,1280),height=canvas.height=Math.round(v.clientHeight*width/v.clientWidth);
  const rect=v.querySelectorAll('.a-column')[i].getBoundingClientRect();
  const x=win?width/2:(rect.left+rect.width/2)*width/v.clientWidth;
  const amount=(win?({'Super Win':96,'Mega Win':75,'Big Win':52}[v.dataset.tier]||26):7)*(m==='ultra'?2:1);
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
  scale,
  animate(b,n){
   const m=quality();if(m==='off')return;
   for(const glyph of b.querySelectorAll('i'))glyph.animate([{transform:'translateY('+(-86*n)+'%) scale(.85)'},{transform:'translateY(6%)',offset:.76},{transform:'none'}],{duration:m==='eco'?95:220,easing:'ease-out'});
  },
  skip:pause,
  move(i,done){
   if(!document.hidden)chime(i,done);
   const m=quality();if(m==='off')return;
   burst(i,done,m);
   if(done&&m!=='eco')v.querySelector('.a-board').animate([{transform:'scale(.92)'},{transform:'scale(1.02)',offset:.6},{transform:'none'}],{duration:520});
   v.style.setProperty('--lit',((i+.5)*100/g.cols)+'%');
  },
  stop(){clearInterval(musicTimer);observer?.disconnect();window.removeEventListener('resize',scale);pause();document.removeEventListener('visibilitychange',turn);}
 };
};
