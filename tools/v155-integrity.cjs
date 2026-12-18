// Audit only synthetic data. Never connect to a real project.
'use strict';
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {audit}=require('../functions/integrity'),{score,entryDigest}=require('../functions/slots');
const hash=s=>createHash('sha256').update(s).digest('hex');
const uid='person',admin='operator',entries=[],requests={};
const wallet={balance:0,seq:0,free:{},distributed:100,returned:0,lastByGame:{},lastDigest:{},bonus:{}};
function add(spin){
 const kind=spin?'spin':'grant',actor=spin?uid:admin,id=hash(String(entries.length));
 const amount=spin?(spin.free?0:10):100,delta=spin?spin.prize-amount:amount;
 requests[id]={uid,actor,fingerprint:hash(JSON.stringify([kind,uid,spin?null:amount,spin?.game??null]))};
 if(spin){spin.id=id;wallet.lastByGame[spin.game]=id;wallet.free[spin.game]=spin.remaining;}
 entries.push({uid,actor,id,kind,seq:++wallet.seq,status:'confirmed',from:actor,to:spin?'slot-engine':uid,
  before:wallet.balance,amount,delta,after:wallet.balance+=delta,spin:spin||null});
 const digest=entryDigest(entries.at(-1));requests[id].digest=digest;
 if(spin)wallet.lastDigest[spin.game]=digest;
}
add();
add({...score([4,4,4,2,3, 1,2,3,2,1, 3,2,1,2,1]),game:'dragon',free:false,remaining:3});
const next=score([1,1,1,2,3, 1,2,3,2,1, 3,2,1,2,1]);
add({...next,game:'dragon',free:true,remaining:2,summary:{count:1,prize:next.prize}});
wallet.bonus.dragon={...entries[2].spin.summary};
const snapshot={uid,wallet,entries,requests};
assert.deepEqual(audit(snapshot),{seq:3,balance:100});
const mutations=[
 s=>delete s.wallet.lastByGame.dragon,
 s=>delete s.wallet.lastByGame,
 s=>s.wallet.bonus.dragon.count++,
 s=>s.wallet.bonus.dragon.prize++,
 s=>s.entries[2].spin.summary.prize++,
 s=>s.entries[2].spin.tier='Super Win',
 s=>s.entries[1].spin.scatter++,
 s=>s.requests[entries[0].id].fingerprint='0'.repeat(64),
 s=>s.requests[hash('extra')]=s.requests[entries[0].id],
 s=>s.entries[1].from=admin,
 s=>s.entries[1].spin.symbols[0]=1,
 s=>s.entries[2].spin.remaining++,
 s=>s.entries[2].spin.game='fake',
 s=>delete s.requests[entries[1].id],
 s=>s.entries.pop(),
 s=>s.entries[1].spin.phase=1,
 s=>delete s.wallet.lastDigest.dragon,
 s=>delete s.requests[entries[0].id].digest
];
for(const [i,mutate] of mutations.entries()){
 const copy=structuredClone(snapshot);mutate(copy);
 assert.throws(()=>audit(copy),undefined,'Corruption '+i+' not detected');
}
const old=structuredClone(snapshot);
for(const receipt of Object.values(old.requests))delete receipt.digest;
delete old.wallet.lastDigest;
assert.throws(()=>audit(old));
assert.equal(audit(old,{legacyThrough:3}).balance,100);
assert.equal(entryDigest({a:1,b:{c:3,d:4}}),entryDigest({b:{d:4,c:3},a:1}));
console.log('PASS full wallet including bonus progress, tampered snapshots rejected',mutations.length);
