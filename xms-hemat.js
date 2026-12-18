(function(){
var css = document.createElement('style');
// The slot dialog has its own Low, reduced-motion and battery overrides.
// Do not suppress reel transforms while the verified response is pending.
css.textContent = '*:not(:where(#arcade155,#arcade155 *)),*::before,*::after{animation:none!important;transition:none!important}' +
'*,*::before,*::after{box-shadow:none!important;text-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;scroll-behavior:auto!important}' +
'.xms-confetti,.xms-spark,.xms-emoji-terbang,.xms-v36-balloon,.xms-v36-coin,.xms-v36-ripple,#xmsV36Fx,#xmsV36Flash,#xmsV38Tepi,#xmsV39Disko{display:none!important}' +
'.cell:not(.mark):not(.free):not(.kena){color:#111!important;-webkit-text-fill-color:#111!important}';
document.head.appendChild(css);
['hujanKoin','kembangApi','balon','confettiBurst','hujanEmoji','disko','kilat','goyangLayar','ledakanBintang','hurufJatuh','chaseMulai','flash','pecahTombol'].forEach(function(n){
if(typeof window[n] === 'function') window[n] = function(){};
});
})();

/* V156: dua palet. Preferensi V154/V155 lama disimpan untuk pemulihan. */
(function(){
const key='xms_theme156';
const themes={
 obsidian:{nama:'Royal Obsidian Gold',bg:'#08090D',surface:'#191B23',accent:'#D4AF37',muted:'#F5D98B',text:'#FFF4D6',border:'#786937'},
 sapphire:{nama:'Galactic Sapphire Diamond',bg:'#050D20',surface:'#102A56',accent:'#287BFF',muted:'#73DFFF',text:'#E5EFFF',border:'#427EB9'}
};
const style=document.createElement('style');
style.id='xmsTemaCss';
style.textContent=Object.entries(themes).map(([id,t])=>{
 const selector='html[data-ui][data-tema="'+id+'"]';
 const vars={
  'bg-page':t.bg,'text-main':t.text,'text-muted':t.muted,'card-bg':t.surface,'card-border':t.border,
  'tile-bg':t.surface,'tile-border':t.border,'tile-text':t.text,'linkbox-bg':t.bg,
  accent:t.accent,'on-accent':t.bg,'btn-sec-bg':t.surface,'btn-sec-text':t.text,
  'btn-dis-bg':t.surface,'btn-dis-text':t.muted,'input-bg':t.bg,'input-border':t.border,
  'input-ro-bg':t.surface,'modal-bg':t.surface,'placeholder-color':t.muted,
  'ui-bg':t.bg,'ui-primary':t.accent,'ui-primary-text':t.bg,
  'lux-gold':t.accent,'lux-ink':t.bg,'lux-cta':t.accent,'lux-line':t.border,'lux-panel':t.surface,
  'v150-gold':t.accent
 };
 return selector+'{'+Object.entries(vars).map(([name,value])=>'--'+name+':'+value).join(';')+'}'+
  selector+' :is(h1.judul-utama,.judul-utama){background:none!important;color:var(--text-main)!important;-webkit-text-fill-color:currentColor!important;filter:none!important;text-shadow:none!important}'+
  selector+' #areaLoggedIn .arena-game .btn:not(:disabled){background:var(--ui-primary)!important;color:var(--ui-primary-text)!important;border-color:var(--accent)!important}'+
  selector+' :is(#areaLoggedIn .v134entry>button,#areaLoggedIn .arena-nav button[aria-current=page],#admin .arena-admin-nav button[aria-current=page]){background:var(--ui-primary)!important;color:var(--ui-primary-text)!important;border-color:var(--accent)!important}'+
  selector+' :is(button,a,input,select,textarea):focus-visible{outline-color:var(--text-muted)!important}';
}).join('');
document.head.appendChild(style);
function preferred(){
 try{
  const stored=localStorage.getItem(key);
  if(Object.hasOwn(themes,stored))return stored;
  return ['rapi','neon'].includes(localStorage.getItem('xms_tema'))?'sapphire':'obsidian';
 }catch{return 'obsidian'}
}
function apply(id){
 if(!Object.hasOwn(themes,id))return;
 document.documentElement.setAttribute('data-tema',id);
 document.querySelector('meta[name=theme-color]')?.setAttribute('content',themes[id].bg);
 document.dispatchEvent(new CustomEvent('xmstema',{detail:id}));
}
window.xmsDaftarTema=themes;
window.xmsTemaAktif=()=>document.documentElement.getAttribute('data-tema')||preferred();
window.xmsTerapTema=apply;
window.xmsSetTema=id=>{
 if(!Object.hasOwn(themes,id))return;
 try{localStorage.setItem(key,id)}catch{}
 apply(id);
 for(const frame of document.querySelectorAll('iframe')){
  try{frame.contentWindow.xmsTerapTema?.(id)}catch{}
 }
};
window.addEventListener('storage',event=>{
 if(event.key===key||event.key==='xms_tema'||event.key===null)apply(preferred());
});
apply(preferred());
})();

/* V132: satu tata letak; abaikan pilihan lama yang tersimpan. */
try{localStorage.removeItem('xms_layout')}catch(e){}

/* V128: tampilan lebih rapi */
(function(){
var c=':root{--on-accent:#04121c}'
+'html{min-height:100%}body{min-height:100vh;background-attachment:fixed!important}'
+'html body #badgeOnlineMengambang{background:rgba(255,255,255,.16)!important;padding:2px 8px!important;font-size:11px!important;top:8px!important;left:12px!important;transform:none!important;box-shadow:none!important;color:#fff!important}'
+'h1.xmsV37Judul{display:none!important}'
+'#logoAtas{display:block;margin:44px auto 0;width:104px;height:104px;object-fit:contain}'
+'.hero-bola{gap:6px!important;margin:6px 0 2px!important}.hero-bola span{width:32px!important;height:32px!important;font-size:14px!important;border-width:1.5px!important}'
+'.sub-utama{font-size:15px!important;margin:4px 0 4px!important}'
+'#areaLoggedIn>.card.xms-accent-cyan{padding:0!important}'
+'#areaLoggedIn>.card,#areaTombolLoginDaftar{margin:0 0 12px!important;padding:16px!important;border-radius:16px!important}'
+'button[onclick*="bukaPopupMasuk"],button[onclick*="openBingo75Home"],button[onclick*="openMultiPlayer"]{background:var(--accent)!important;color:var(--on-accent)!important;border:0!important;border-radius:14px!important;font-size:16px!important;padding:15px!important;font-weight:900!important}'
+'button[onclick*="bukaPopupDaftar"],button[onclick*="bukaPopupBantuan"],button[onclick*="bukaPopupCaraMain"],button[onclick*="openAdminPanel"]{background:var(--btn-sec-bg)!important;color:var(--btn-sec-text)!important;border:1.5px solid var(--card-border)!important;border-radius:14px!important}';
var st=document.createElement('style');st.id='xmsRapiCss';st.textContent=c;document.head.appendChild(st);
})();
