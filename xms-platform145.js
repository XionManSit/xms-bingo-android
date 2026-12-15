/* V145: shared web/embedded platform boundary. No network or Firebase writes. */
(function(root){'use strict';
const publicBase='https://xionmansit.github.io/xmsbingonew/';
const embedded=root.__XMS_EMBEDDED_145__===true;
function roomLink(kind,code){if(!['room','multi','papan'].includes(kind))throw Error('Jenis room tidak dikenal');const u=new URL(publicBase);u.searchParams.set(kind,String(code));return u.href;}
function plugin(){try{return root.top.Capacitor?.Plugins?.XmsNative||root.Capacitor?.Plugins?.XmsNative;}catch(e){return root.Capacitor?.Plugins?.XmsNative;}}
async function shareText(text){if(!embedded||!plugin())return false;try{await plugin().shareText({text:String(text).slice(0,4096)});return true;}catch(e){return false;}}
root.XMS145=Object.freeze({embedded,publicBase,roomLink,shareText});
if(embedded){const oldOpen=root.open?.bind(root);root.open=function(url,target,features){let u;try{u=new URL(url,root.location.href);}catch(e){return null;}
if(u.origin===root.location.origin){root.top.location.assign(u.href);return null;}
if(u.protocol==='https:'){const p=plugin();if(p){p.openExternal({url:u.href}).catch(()=>{root.alert('Tidak dapat membuka tautan eksternal.');});return null;}return oldOpen?.(u.href,target,features);}
return null;};}
if(typeof module!=='undefined'&&module.exports)module.exports=root.XMS145;
})(typeof window!=='undefined'?window:globalThis);
