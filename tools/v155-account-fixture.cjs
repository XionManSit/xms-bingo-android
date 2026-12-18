// Inject through Playwright or CDP only. No account fixture is packaged.
module.exports=async function syntheticAccount(limit=Infinity){
 const l=frameWindow('frame-landing');
 l.firebase.auth=()=>({currentUser:{uid:'demo',email:'demo@example.invalid'}});
 window.xmsUid=()=> 'demo';
 window.xmsApi=async(m,k)=>k.includes('emailIndex/')?{uid:'demo',username:'Demo'}:null;
 const wallet={balance:1000,seq:0,free:{},bonus:{}},entries=[];
 window.qaNext=null;
 XMSWallet.recover=async()=>false;
 XMSWallet.request=async()=>structuredClone({wallet,entries});
 XMSWallet.change=async({kind,game})=>{
  if(!XMSOnline.allowed()||kind!=='spin'||xmsUid()!=='demo')throw Error('Unauthorized fixture call');
  const [cols,h]=XMSSpin.sizes[game];
  const result=qaNext||XMSSpin.score(Array.from({length:cols*h},(_,i)=>i<3?1:i===3?2:i%3+1),game);
  qaNext=null;
  const free=!!wallet.free[game],before=wallet.balance;
  const remaining=(wallet.free[game]||0)-Number(free)+result.freeAward;
  wallet.free[game]=remaining;
  const progress=wallet.bonus[game]||{count:0,prize:0};
  if(free){progress.count++;progress.prize+=result.prize;}
  if(remaining)wallet.bonus[game]=progress;
  else delete wallet.bonus[game];
  const delta=result.prize-(free?0:10);
  wallet.balance+=delta;
  const entry={kind,seq:++wallet.seq,uid:'demo',actor:'demo',id:crypto.randomUUID(),time:Date.now(),
   delta,before,after:wallet.balance,status:'confirmed',from:'demo',to:'slot-engine',
   spin:{game,remaining,free,...result}};
  entries.unshift(entry);
  if(entries.length>limit)entries.length=limit;
  return structuredClone(entry);
 };
 setAuthUser({username:'Demo'});l.renderTampilanUser({username:'Demo'});
 return await XMSOnline.changed();
};
