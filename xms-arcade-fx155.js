/* One surface per game. No animation loop outside a short burst. */
window.XMSArcadeFX=function(v,g){
 let audio,raf=0,drift=0,beat=0;
 function volume(key,n){return Math.min(1,Math.max(0,Number(localStorage.getItem('slot155.'+key)??n)/100));}
 function music(){
  if(!audio||document.hidden||localStorage.getItem('xms_musik')==='OFF'||localStorage.getItem('xms_suara')==='OFF')return;
  const level=volume('music',0);
  if(!level)return;
  const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime;
  o.type='triangle';o.frequency.value=g.pitch*[147,220,196,247,165,220,294,247][beat++%8];o.connect(a);a.connect(audio.destination);
  a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.07*level+.0001,t+.08);
  a.gain.exponentialRampToValueAtTime(.0001,t+.5);o.start(t);o.stop(t+.52);
 }
 const musicTimer=setInterval(music,540);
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
   if(prefs.vibration!==false&&quality()!=='eco')navigator.vibrate?.(done?[24,60,46]:10);
   if(localStorage.getItem('xms_suara')==='OFF'||!window.AudioContext)return;
   audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});
   const level=volume('fx',60);if(!level)return;
   const pan=audio.createStereoPanner();pan.pan.value=i/(g.cols-1)*1.6-.8;pan.connect(audio.destination);
   const notes=done?[392,494,587,784,988]:[[294,330,370,440,494,587][i]];
   notes.forEach((freq,n)=>{
    const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+n*.084;
    o.frequency.value=freq*g.pitch;o.type='sine';o.connect(a);a.connect(pan);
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
  const amount=(win?60:7)*(m==='ultra'?2:1);
  const particles=Array.from({length:amount},(_,j)=>({dx:(Math.random()-.5)*width*(win?1.45:.23),dy:(Math.random()+.08)*height*(win?1.55:.54),color:[g.color,'#ffd879','#fff'][j%3]}));
  let t0=performance.now(),last=-100;
  const tick=t=>{
   const f=Math.max(0,(t-t0)/(win?1170:325));
   if(f>=1||document.hidden){ctx.clearRect(0,0,width,height);return;}
   raf=requestAnimationFrame(tick);if(t-last<(m==='ultra'?15:30))return;last=t;
   ctx.clearRect(0,0,width,height);ctx.globalAlpha=1-f;
   for(const p of particles){
    ctx.fillStyle=p.color;ctx.fillRect(x+p.dx*f,height*(.54+f*f)-p.dy*f,2+f*2,4);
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
  move(i,done){
   const m=quality();if(m==='off')return;
   chime(i,done);burst(i,done,m);
   if(done&&m!=='eco')v.querySelector('.a-board').animate([{transform:'scale(.92)'},{transform:'scale(1.02)',offset:.6},{transform:'none'}],{duration:520});
   v.style.setProperty('--lit',((i+.5)*100/g.cols)+'%');
  },
  stop(){clearInterval(musicTimer);observer?.disconnect();window.removeEventListener('resize',scale);pause();document.removeEventListener('visibilitychange',turn);}
 };
};
