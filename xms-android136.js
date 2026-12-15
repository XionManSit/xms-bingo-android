/* V136: install prompt for the existing PWA; no native SDK dependency. */
(()=>{
 'use strict';
 let pending=null,button=null,installing=false,installed=false;
 const mode=()=>window.XMS145?.embedded||installed||navigator.standalone===true||['standalone','fullscreen','minimal-ui'].some(m=>matchMedia('(display-mode: '+m+')').matches)||document.referrer.startsWith('android-app://');
 function refresh(){if(!button)return;button.hidden=mode();button.textContent=pending?'📲 Instal XMS Bingo':'📲 Cara instal aplikasi';button.disabled=installing;}
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pending=e;refresh();});
 window.addEventListener('appinstalled',()=>{installed=true;pending=null;refresh();});
 function help(){
  let d=document.getElementById('xms136InstallHelp');if(!d){d=document.createElement('dialog');d.id='xms136InstallHelp';d.innerHTML='<h2>Instal XMS Bingo</h2><p>Di Chrome Android, buka menu ⋮, pilih Tambahkan ke layar utama, lalu Instal jika tersedia.</p><p>Jika pilihan belum muncul, pastikan membuka alamat HTTPS XMS Bingo di Chrome, bukan browser dalam aplikasi lain. Jika sudah terpasang, buka ikon XMS Bingo dari layar utama.</p><p>Di iPhone, buka Safari → Bagikan → Tambahkan ke Layar Utama.</p><button type="button">Tutup</button>';d.querySelector('button').onclick=()=>d.close();document.body.append(d);}
  if(typeof d.showModal==='function'){if(!d.open)d.showModal();}else alert('Buka menu browser → Tambahkan ke layar utama → Instal jika tersedia.');
 }
 async function install(){if(installing||mode())return;const event=pending;if(!event){help();return;}pending=null;installing=true;refresh();try{await event.prompt();const result=await event.userChoice;if(result&&result.outcome==='accepted')installed=true;}catch(e){help();}finally{installing=false;refresh();}}
 function mount(){const menu=document.getElementById('popupMenuShell');if(!menu)return;button=document.createElement('button');button.type='button';button.id='xms136Install';button.onclick=install;menu.append(button);refresh();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
