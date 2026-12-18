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

/* V128: pilihan tema (disimpan di HP masing-masing) */
(function(){
var T={
neon:{nama:'🎮 Neon Gaming',bg:'#101027'},
rapi:{nama:'🌙 Neon Rapi',bg:'#0b1120',
 v:{'bg-page':'#0b1120','text-main':'#f1f5f9','text-muted':'#94a3b8','card-bg':'#172235','card-border':'#2b3b55','card-shadow':'none','tile-bg':'#0f172a','tile-border':'#34445e','tile-text':'#f1f5f9','linkbox-bg':'#0f172a','accent':'#a5b4fc','btn-sec-bg':'#1e293b','btn-sec-text':'#c7d2fe','btn-dis-bg':'#1e293b','btn-dis-text':'#64748b','input-bg':'#0f172a','input-border':'#3b4a65','input-ro-bg':'#111a30','modal-bg':'#172235','placeholder-color':'#64748b','on-accent':'#04121c'},
 h1:'linear-gradient(90deg,#e0e7ff,#a5b4fc)'},
ceria:{nama:'☀️ Terang Ceria',bg:'#fff3c4',
 v:{'bg-page':'#fff5f8','text-main':'#2a1450','text-muted':'#5b4b8a','card-bg':'#ffffff','card-border':'#eac8d9','card-shadow':'none','tile-bg':'#ffffff','tile-border':'#eac8d9','tile-text':'#2a1450','linkbox-bg':'#fff3c4','accent':'#a91e66','btn-sec-bg':'#ffe0f0','btn-sec-text':'#b0136e','btn-dis-bg':'#e5e0f0','btn-dis-text':'#8a84a8','input-bg':'#ffffff','input-border':'#bd8ba6','input-ro-bg':'#f6efff','modal-bg':'#ffffff','placeholder-color':'#8b7bb5','on-accent':'#ffffff','danger-text':'#c0143c','warn-text':'#9a6700','ok-text':'#15803d'},
 h1:'linear-gradient(90deg,#f97316,#ec4899,#8b5cf6)'},
minimal:{nama:'⬜ Minimalis',bg:'#f3f4f6',
 v:{'bg-page':'#f3f4f6','text-main':'#111827','text-muted':'#4b5563','card-bg':'#ffffff','card-border':'#d1d5db','card-shadow':'none','tile-bg':'#ffffff','tile-border':'#d1d5db','tile-text':'#111827','linkbox-bg':'#f9fafb','accent':'#2563eb','btn-sec-bg':'#e5e7eb','btn-sec-text':'#1f2937','btn-dis-bg':'#e5e7eb','btn-dis-text':'#9ca3af','input-bg':'#ffffff','input-border':'#9ca3af','input-ro-bg':'#f3f4f6','modal-bg':'#ffffff','placeholder-color':'#9ca3af','on-accent':'#ffffff','danger-text':'#b91c1c','warn-text':'#92400e','ok-text':'#15803d'},
 h1:'linear-gradient(90deg,#111827,#374151)'},
retro:{nama:'🎱 Retro Bingo',bg:'#2a0a0a',
 v:{'bg-page':'#281518','text-main':'#fff3c4','text-muted':'#f2cf86','card-bg':'#43262a','card-border':'#775049','card-shadow':'none','tile-bg':'#4a1212','tile-border':'#775049','tile-text':'#fff3c4','linkbox-bg':'#2f0b0b','accent':'#facc15','btn-sec-bg':'#5a1a1a','btn-sec-text':'#facc15','btn-dis-bg':'#3a1c1c','btn-dis-text':'#a78b6b','input-bg':'#2a0a0a','input-border':'#916a59','input-ro-bg':'#341010','modal-bg':'#3d0f0f','placeholder-color':'#b79a6a','on-accent':'#2a0a0a'},
 h1:'linear-gradient(90deg,#facc15,#ef4444,#22c55e)'}
};
var css='';
Object.keys(T).forEach(function(id){var t=T[id];if(!t.v)return;
 var s='html[data-tema="'+id+'"]';
 css+=s+'{'+Object.keys(t.v).map(function(k){return '--'+k+':'+t.v[k]}).join(';')+'}';
 css+=s+' body{background:var(--bg-page)!important;color:var(--text-main)!important}';
 css+=s+' h1.judul-utama{background:'+t.h1+'!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important;filter:none!important}';
});
var st=document.createElement('style');st.id='xmsTemaCss';st.textContent=css;document.head.appendChild(st);
function ambil(){var x='rapi';try{x=localStorage.getItem('xms_tema')||'rapi'}catch(e){}return T[x]?x:'rapi';}
function terap(id){if(!T[id])id='rapi';document.documentElement.setAttribute('data-tema',id);
 try{var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',T[id].bg);}catch(e){}
 try{document.dispatchEvent(new CustomEvent('xmstema',{detail:id}))}catch(e){} }
window.xmsDaftarTema=T;
window.xmsTemaAktif=function(){return document.documentElement.getAttribute('data-tema')||'neon'};
window.xmsTerapTema=terap;
window.xmsSetTema=function(id){if(!T[id])return;try{localStorage.setItem('xms_tema',id)}catch(e){}terap(id);
 try{[].forEach.call(document.querySelectorAll('iframe'),function(f){try{f.contentWindow.xmsTerapTema&&f.contentWindow.xmsTerapTema(id)}catch(e){}})}catch(e){}};
window.addEventListener('storage',function(e){if(e.key==='xms_tema')terap(ambil())});
terap(ambil());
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
