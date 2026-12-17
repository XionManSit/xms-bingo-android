// Five local stages. Effects never choose symbols, change the wallet or issue a spin.
window.XMSWorld155=function(v,g,sky,quality,signal){
 'use strict';
 const stage=v.querySelector('.a-stage');
 const url=bonus=>'url("arc-'+g.id+(bonus?'-bonus':'-sky')+'.webp")';
 const doors={
  dragon:['perspective(700px) rotateY(98deg)','perspective(700px) rotateY(-98deg)'],
  pharaoh:['translateY(-105%)','translateY(105%)'],
  golden:['translateX(-102%) scale(.78)','translateX(102%) scale(.78)'],
  double:['translate(-105%,-22%) rotate(-17deg)','translate(105%,-22%) rotate(17deg)'],
  mega:['scale(2.4) rotate(125deg)','scale(2.4) rotate(-125deg)']
 };
 const themes={
  dragon:['fire','wyrm','empire'],pharaoh:['sun','mask','temple'],golden:['gold','diamonds','throne'],
  double:['lights','tree','festival'],mega:['star','nebula','galaxy']
 };
 let cancel=null;
 const skip=()=>cancel?.();
 function world(bonus){
  sky.style.backgroundImage=url(bonus);
  v.classList.toggle('bonus155',bonus);
 }
 const high=()=>['balanced','ultra'].includes(quality());
 function entering(node,exit=false){
  if(!high())return;
  const frames=[{opacity:0,transform:'translateY(3%) scale(.96)'},{opacity:1,transform:'none'}];
  return node.animate(exit?frames.reverse():frames,{duration:exit?145:290,easing:'ease-out'}).finished.catch(()=>{});
 }
 function cross(bonus,title){
  if(!high()){signal(bonus);return;}
  skip();
  return new Promise(resolve=>{
   let timer,active=true;
   const layer=document.createElement('div');
   layer.className='a-cross';layer.dataset.direction=bonus?'in':'out';
   layer.setAttribute('aria-hidden','true');layer.style.backgroundImage=url(bonus);
   const text=document.createElement('strong');text.textContent=bonus?title:g.title;
   const sides=doors[g.id].map((end,i)=>{
    const door=document.createElement('b');door.className='gate-'+i;
    const medallion=document.createElement('i');door.append(medallion);
    layer.append(door);
    return {door,end};
   });
   layer.append(text);
   function done(){
    if(!active)return;
    active=false;clearTimeout(timer);layer.remove();delete v.dataset.transition;
    cancel=null;resolve();
   }
   cancel=done;
   // First let the winning scatter icons turn over on their actual cells.
   timer=setTimeout(()=>{
    if(document.hidden||!v.open||!high())return done();
    signal(bonus);
    v.dataset.transition=layer.dataset.direction;v.append(layer);
    const hold={duration:1420,fill:'both',easing:'linear'};
    layer.animate([{opacity:0},{opacity:1,offset:.13},{opacity:1,offset:.86},{opacity:0}],hold);
    for(const {door,end} of sides){
     door.animate([{transform:'none'},{transform:end,opacity:g.id==='mega'?0:1}],{duration:700,delay:175,fill:'both',easing:'cubic-bezier(.65,.05,.22,1)'});
    }
    text.animate([{opacity:0,transform:'scale(.78)'},{opacity:1,transform:'none'}],{duration:360,delay:410,fill:'both'});
    timer=setTimeout(()=>{world(bonus);timer=setTimeout(done,240);},1190);
   },bonus?815:920);
  });
 }
 function celebrate(tier){
  const i=['Big Win','Mega Win','Super Win'].indexOf(tier);
  if(!high()||!tier)return;
  if(i<0){
   stage.animate([{filter:'none'},{filter:'drop-shadow(0 0 9px '+g.color+')'},{filter:'none'}],{duration:530});
   return;
  }
  const name=themes[g.id][i],count=quality()==='ultra'?14:8;
  const ornament=document.createElement('div');ornament.className='a-triumph '+name;
  ornament.setAttribute('aria-hidden','true');v.append(ornament);
  for(let j=0;j<count;j++){
   const token=document.createElement('i'),a=j*2*Math.PI/count,side=j%2?1:-1;
   ornament.append(token);
   let x=50+42*Math.cos(a),y=50+37*Math.sin(a),angle=0,from='scale(.18)',to='translateY(-28px)';
   if(['fire','lights','gold','diamonds','festival'].includes(name)){
    x=5+90*j/(count-1);y=name==='diamonds'?22+19*(j%3):71+10*(j%2);
    from='translateY(32px) scale(.3)';to='translateY(-46vh) rotate('+(name==='lights'?0:side*85)+'deg)';
   }else if(['empire','temple','throne','tree'].includes(name)){
    x=50+side*(35+j*1.1);y=80-j*60/count;
    from='translateY(30vh) scale(.12)';to='scale(1.35)';
   }else if(['star','nebula','galaxy','sun'].includes(name)){
    angle=360*j/count;from='translate('+(50-x)+'vw,'+(50-y)+'vh) scale(.15)';
    to='rotate('+angle+'deg) scale(1.65)';
   }else if(name==='wyrm'||name==='mask'){
    x=50+side*(32+7*Math.sin(a));y=18+j*62/count;angle=side*18;
   }
   token.style.left=x+'%';token.style.top=y+'%';
   token.animate([{opacity:0,transform:from},{opacity:.96,transform:'rotate('+angle+'deg)',offset:.35},{opacity:0,transform:to}],
    {duration:780+i*230,delay:j*22,fill:'both'});
  }
  const motion=name==='galaxy'?360:name==='nebula'?-55:name==='festival'?15:0;
  ornament.animate([{transform:'none'},{transform:'rotate('+motion+'deg)'}],{duration:1160+i*240}).finished.catch(()=>{}).finally(()=>ornament.remove());
 }
 return {world,cross,skip,entering,celebrate};
};
