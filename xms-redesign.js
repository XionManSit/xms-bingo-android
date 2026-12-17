/* Local view state only; no changes to Firebase, account or game rules. */
(function(){
 const area=document.getElementById('areaLoggedIn');
 window.arenaCari=function(value){if(!area)return;const q=String(value||'').toLowerCase().trim();let count=0;area.querySelectorAll('.arena-game').forEach(card=>{const match=card.textContent.toLowerCase().includes(q);card.classList.toggle('arena-filtered',!match);if(match&&!card.classList.contains('lux-exclude')&&card.style.display!=='none')count++;});const e=document.getElementById('arenaEmpty');if(e)e.hidden=count!==0;};
 window.arenaTab=function(tab){if(!area||!['home','games'].includes(tab))return;area.dataset.arenaTab=tab;area.querySelectorAll('[data-tab]').forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});if(tab==='games'&&area.dataset.papan==='tutup'&&typeof xmsTogglePapan==='function')xmsTogglePapan();window.scrollTo(0,0);};
 window.arenaAdmin=function(tab){document.querySelectorAll('#admin>[data-admin-group]').forEach(c=>c.classList.toggle('arena-admin-filtered',tab!=='semua'&&c.dataset.adminGroup!==tab));document.querySelectorAll('[data-admin-tab]').forEach(b=>{if(b.dataset.adminTab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});};
 if(area){const f=area.querySelector('.arena-featured');const b=document.createElement('button');b.type='button';b.className='arena-all-games';b.textContent='Lihat semua 26 permainan →';b.onclick=()=>arenaTab('games');f.appendChild(b);}
 if(document.querySelector('.arena-admin-nav'))arenaAdmin('ringkas');
})();
