/* Shared components. Only user text nodes, never HTML from the database. */
(function(w){
'use strict';
const d=document, page=d.documentElement.dataset.ui, $=s=>d.querySelector(s);
function el(tag,cls='',text){
 const e=d.createElement(tag);e.className=cls;
 if(text!==undefined)e.textContent=text;
 return e;
}
function message(host,text,kind='empty'){
 const msg=el('div','u-state '+kind,text);
 msg.setAttribute('role',kind==='error'?'alert':'status');host.replaceChildren(msg);return msg;
}
function button(label,fn,cls=''){
 const b=el('button','u-btn '+cls,label);b.type='button';
 b.onclick=async()=>{
  if(b.disabled)return;
  b.disabled=true;
  try{await fn(b);}catch(e){notify(e.message,true);}finally{b.disabled=false;}
 };
 return b;
}
function notify(text,err=false){
 let host=Array.from(d.querySelectorAll('dialog[open]')).pop()||d.body;
 const bar=el('div','u-notice'+(err?' error':''),text);bar.setAttribute('role',err?'alert':'status');
 host.querySelector('.u-notice')?.remove();host.append(bar);setTimeout(()=>bar.remove(),4000);
}
function dialog(title){
 const v=el('dialog','u-dialog'),h=el('header'),body=el('section','u-body');
 h.append(el('h2','',title),button('Tutup',()=>v.close()));v.append(h,body);
 v.setAttribute('aria-label',title);v.addEventListener('close',()=>v.remove(),{once:true});
 d.body.append(v);v.showModal();w.parent.XMS137?.arm();return {v,body};
}
function confirmAction(title,detail){
 return new Promise(resolve=>{
  const {v,body}=dialog(title);
  body.append(el('p','',detail),button('Konfirmasi',()=>v.close('ok'),'gold'));
  v.addEventListener('close',()=>resolve(v.returnValue==='ok'),{once:true});
 });
}
function landing(){
 try{return w.frameWindow?.('frame-landing')||w;}catch{return w;}
}
const logged=$('#areaLoggedIn');
let screen,epoch=0;
function active(){return !!logged&&!logged.classList.contains('hidden');}
function route(name){
 if(!active()||!['home','games','chat','rank','profile'].includes(name))return;
 const seq=++epoch;
 logged.dataset.arenaTab=name;
 d.querySelectorAll('.arena-nav [data-tab]').forEach(b=>{
  if(b.dataset.tab===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 });
 screen.hidden=['home','games'].includes(name);screen.replaceChildren();
 if(name==='games'&&logged.dataset.papan==='tutup')w.xmsTogglePapan?.();
 if(!screen.hidden){
  const title={chat:'Chat global',rank:'Ranking',profile:'Profil'}[name];
  const section=el('div','u-stack');
  screen.append(el('h2','u-title',title),section);
  const current=()=>seq===epoch&&active()&&section.isConnected;
  const render=api.routes[name];
  if(render)Promise.resolve(render(section,current)).catch(e=>{
   if(current())message(section,e.message,'error').append(button('Coba lagi',()=>route(name)));
  });
 }
 w.scrollTo(0,0);w.parent.XMS137?.arm();
 d.dispatchEvent(new CustomEvent('xms155tab',{detail:name}));
}
function backTarget(){
 const frame=$('iframe.xms-frame.aktif')?.contentWindow;
 for(const win of [w,frame]){
  const modal=Array.from(win?.document.querySelectorAll('dialog.u-dialog[open],dialog.u-game[open]')||[]).pop();
  if(modal)return modal.xmsExit||(()=>modal.close());
 }
 return null;
}
function tabBack(){
 if(page!=='index'||!['landing',undefined].includes(d.documentElement.dataset.view))return null;
 const l=landing(),box=l.document?.getElementById('areaLoggedIn');
 if(!box||box.classList.contains('hidden'))return null;
 for(const id of ['xmsOv','modalPeringkat']){
  const m=l.document.getElementById(id);
  if(m?.getClientRects().length)return ()=>{m.style.display='none';};
 }
 return box.dataset.arenaTab!=='home'?()=>l.arenaTab('home'):null;
}
const api=w.XMS155={el,button,message,notify,dialog,confirmAction,active,route,routes:{},backTarget,tabBack};
const recent=new WeakMap();
d.addEventListener('click',ev=>{
 const b=ev.target.closest?.('.arena-nav button,.arena-game button,.u-btn,.arena-admin-nav button,.v140quick button,.v134tiles button,.v138grid button,#x153Actions button');
 if(!b)return;
 const t=performance.now();
 if(t-(recent.get(b)??-1000)<330){ev.preventDefault();ev.stopImmediatePropagation();return;}
 recent.set(b,t);
},true);
if(logged){
 screen=el('section','u-screen');screen.hidden=true;
 logged.querySelector('.arena-nav').before(screen);w.arenaTab=route;
 api.routes.chat=host=>host.append(button('Buka chat global',()=>w.parent.XMS138.chat()));
 api.routes.profile=host=>host.append(button('Profil & misi',()=>w.xmsBukaProfil()));
 api.routes.rank=async(host,current)=>{
  host.append(button('Pertandingan terverifikasi',()=>w.parent.XMS138.ranked(),'gold'),
   button('Ranking per game',()=>w.parent.XMS134.rankings()),el('small','','Peringkat santai · statistik lama'));
  const list=el('div','u-stack');host.append(list);message(list,'Memuat peringkat…','loading');
  const rows=await w.parent.xmsApi('GET','/statistik.json?orderBy=%22menang%22&limitToLast=50');
  if(!current())return;
  const ranked=Object.entries(rows||{}).filter(([,s])=>s.main>0).sort((a,b)=>b[1].menang-a[1].menang||a[1].main-b[1].main).slice(0,15);
  list.replaceChildren();
  if(!ranked.length)message(list,'Belum ada pertandingan. Mainkan satu ronde bersama teman.');
  ranked.forEach(([n,s],i)=>w.XMS154.rank(list,{n,wins:s.menang||0,points:s.main||0},i,'Pemain'));
  for(const e of list.querySelectorAll('.lux-rank > strong:last-child'))e.textContent=e.textContent.replace('poin','main');
 };
 d.addEventListener('xms155login',()=>{if(!active()){epoch++;screen.replaceChildren();logged.dataset.arenaTab='home';}else route('home');});
}
d.addEventListener('visibilitychange',()=>d.documentElement.toggleAttribute('data-u-paused',d.hidden));
})(window);
