// Exercise independent sign-ins on loopback only. No token or identifier goes to stdout.
'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const wait=()=>new Promise(resolve=>setTimeout(resolve,1200));
module.exports=async function sessions({url,admin,first,other,send,store}){
 assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/slot155$/);
 const wallet={kind:'wallet'},history={kind:'history'};
 await wait();
 const second=await first.renew();
 assert(first.token!==second.token&&first.uid===second.uid);
 const uid=first.uid;
 const grant={kind:'grant',amount:100,id:randomUUID(),uid};
 await send(admin,grant);
 const back=()=>({kind:'return',amount:100,id:randomUUID()});
 const actors=[first,second];
 // Two distinct return requests must not overdraw even when both clients have the same old balance.
 const responses=await Promise.all(actors.map(actor=>fetch(url,{method:'POST',headers:{
  'Content-Type':'application/json',Authorization:'Bearer '+actor.token
 },body:JSON.stringify(back())})));
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,400]);
 for(const response of responses)await response.text();
 const before=await send(first,wallet);
 assert.equal(before.wallet.balance,0);assert.equal(before.wallet.seq,2);
 assert.deepEqual(await send(second,wallet),before);
 await send(admin,{...grant,id:randomUUID()});
 const spin={kind:'spin',game:'mega',id:randomUUID()};
 const [a,b]=await Promise.all(actors.map(actor=>send(actor,spin)));
 assert.deepEqual(a,b);assert.equal(a.entry.seq,4);
 const reconcile={kind:'reconcile',id:spin.id};
 assert.deepEqual(await send(second,reconcile),a);
 assert.deepEqual(await send(other,reconcile),{cancelled:true});
 const resume={kind:'resume',game:spin.game};
 const x=await send(first,resume);
 assert.deepEqual(x,await send(second,resume));
 assert.deepEqual(x.entries,[{spin:a.entry.spin}]);
 assert.equal(x.wallet.balance,90+a.entry.spin.prize);
 assert.equal((await send(other,wallet)).wallet.balance,0);
 assert.deepEqual((await send(other,resume)).entries,[]);
 assert.equal((await send(first,history)).entries.length,4);
 const monitor=await send(admin,{kind:'monitor'});
 assert.equal(monitor.stats.mega.rounds,1);
 console.log('PASS two independent Auth tokens, concurrent returns, one spin receipt, two matching sessions, isolated third UID');
 await wait();
 await send(admin,{kind:'revoke',id:randomUUID(),uid});
 for(const actor of actors)await send(actor,history,401);
 await wait();
 const fresh=await first.renew();
 assert.deepEqual(await send(fresh,resume),x);
 assert.deepEqual(await send(fresh,spin),a);
 assert.equal((await send(fresh,history)).entries.length,4);
 assert.equal((await store.collection('slotWallets155').doc(uid).collection('entries').get()).size,4);
 console.log('PASS both revoked sessions rejected, new login retained balance and last result, old request replay made no extra entry');
};
