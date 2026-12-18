const CACHE_NAMA='xms-bingo-v156-art4';
const FILE_INTI=["404.html","admin.html","bingo75.html","favicon.ico","icon-192.png","icon-512.png","index.html","landing.html","logo.png","manifest.json","multi.html","papan.html","ss-1.png","ss-2.png","tentang.html","xms-134.css","xms-134.js","xms-135.css","xms-135.js","xms-138-core.js","xms-138-server.js","xms-138.css","xms-138.js","xms-139-core.js","xms-139.css","xms-139.js","xms-140-core.js","xms-140.css","xms-140.js","xms-141-core.js","xms-141.css","xms-141.js","xms-142.css","xms-142.js","xms-143.css","xms-144.css","xms-android136.css","xms-android136.js","xms-android137.css","xms-android137.js","xms-art143.js","xms-bot135.js","xms-frame137.js","xms-game132.css","xms-game132.js","xms-hemat.js","xms-menu148.js","xms-modern.css","xms-motion144.js","xms-platform145.js","xms-premium149.css","xms-premium149.js","xms-redesign.css","xms-redesign.js","xms-room133.js","xms.css","lux-gate.webp","lux-join.webp","lux-crest.webp","lux-podium.webp","lux-club.webp","lux-chat.webp","lux-command.webp","lux-stats.webp","lux-trophy.webp","lux-bot.webp","xms-154.css","xms-154.js","xms-qr154.js","xms-155.css","xms-155.js","xms-social155.js","xms-ledger155.js","xms-arcade155.js","xms-catalog156.js","xms-arcade155.css","arc-double-cover.webp","arc-double-sky.webp","arc-double.webp","arc-dragon-cover.webp","arc-dragon-sky.webp","arc-dragon.webp","arc-golden-cover.webp","arc-golden-sky.webp","arc-golden.webp","arc-mega-cover.webp","arc-mega-sky.webp","arc-mega.webp","arc-pharaoh-cover.webp","arc-pharaoh-sky.webp","arc-pharaoh.webp","xms-arcade-fx155.js","xms-online155.js","xms-extreme155.js","xms-wallet155.js","xms-health155.js","xms-spin155.js","xms-admin155.js","arc-double-natural.webp","arc-dragon-natural.webp","arc-golden-natural.webp","arc-mega-natural.webp","arc-pharaoh-natural.webp","xms-world155.js","arc-double-bonus.webp","arc-dragon-bonus.webp","arc-golden-bonus.webp","arc-mega-bonus.webp","arc-pharaoh-bonus.webp"];
const scope=new URL(self.registration.scope);
const allowed=new Set(FILE_INTI.map(f=>new URL(f,scope).pathname));
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE_NAMA);await c.addAll(FILE_INTI.map(f=>new Request(new URL(f,scope),{cache:'reload'})));const shell=await c.match(new URL('index.html',scope).href);if(!shell||!(await shell.text()).includes("VERSI_SHELL = 'V156'")){await caches.delete(CACHE_NAMA);throw Error('Deployment belum konsisten');}})()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^xms-bingo-v\d+(-art\d+)?$/.test(k)&&k!==CACHE_NAMA).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting();if(e.data==='CHECK_UPDATE_SAFE'&&e.ports[0])e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{let top=cs.filter(c=>c.url.startsWith(scope.href)&&c.frameType!=='nested');e.ports[0].postMessage({safe:top.length===1&&top[0].id===e.source?.id});}));});
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 if(url.searchParams.has('cek')||url.searchParams.has('cb')||url.searchParams.has('update')||url.pathname.endsWith('/sw.js')){e.respondWith(fetch(req,{cache:'no-store'}));return;}
 if(url.pathname===scope.pathname)url.pathname+='index.html';
 if(!allowed.has(url.pathname))return;
 const key=new URL(url.pathname,scope.origin).href;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAMA);
  const isCode=/\.(html|js|css|json)$/.test(url.pathname);
  const hit=await cache.match(key);if(hit)return hit;
  try{const res=await fetch(req,{cache:isCode?'no-store':'default'});if(res.ok&&res.type==='basic')await cache.put(key,res.clone());return res;}
  catch(err){const hit=await cache.match(key);if(hit)return hit;return new Response('Tidak ada koneksi dan file belum tersimpan.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
 })());
});

self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const c=windows.find(w=>w.url.startsWith(scope.href));if(c){await c.focus();return;}await self.clients.openWindow(new URL('index.html',scope).href);})());});

self.addEventListener('push',e=>{let d;try{d=e.data?.json();}catch(x){return;}if(d?.kind==='invite')e.waitUntil(self.registration.showNotification('XMS Bingo',{body:'Ada undangan bermain baru.',icon:'icon-192.png',tag:'xms-invite',data:{kind:'invite'}}));});
