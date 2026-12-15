const fs=require('node:fs');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {ref,get,set,remove}=require('firebase/database');
(async()=>{
const env=await initializeTestEnvironment({projectId:'demo-xms-v153',database:{host:'127.0.0.1',port:9000,rules:fs.readFileSync('database.rules.json','utf8')}});
try{
await env.withSecurityRulesDisabled(async c=>set(ref(c.database()),{config:{admin:{email:'admin@example.test'},users:{alice:{email:'alice@example.test',username:'alice',authUid:'alice',role:'player'}}}}));
const anon=env.unauthenticatedContext().database();
const player=env.authenticatedContext('alice',{email:'alice@example.test',email_verified:true}).database();
const admin=env.authenticatedContext('admin',{email:'admin@example.test',email_verified:true}).database();
const unverified=env.authenticatedContext('fake',{email:'admin@example.test',email_verified:false}).database();
await assertFails(get(ref(anon)));
await assertFails(set(ref(anon,'config/admin/pin'),'sha256:'+'a'.repeat(64)));
await assertFails(set(ref(player,'config/admin/pin'),'sha256:'+'a'.repeat(64)));
await assertFails(set(ref(unverified,'config/admin/pin'),'sha256:'+'a'.repeat(64)));
await assertSucceeds(set(ref(admin,'config/admin/pin'),'sha256:'+'a'.repeat(64)));
await assertFails(set(ref(admin,'config/admin/pin'),'1234'));
await assertFails(remove(ref(admin,'config/admin/pin')));
await assertFails(remove(ref(player,'config/admin/pin')));
await assertFails(get(ref(player,'config/admin/pin')));
await assertSucceeds(get(ref(admin,'config/admin/pin')));
await assertFails(get(ref(anon,'log/test')));
await assertFails(get(ref(player,'log/test')));
await assertFails(set(ref(player,'log/test'),{t:1,teks:'fake'}));
await assertSucceeds(set(ref(admin,'log/test'),{t:1,teks:'audit'}));
await assertFails(set(ref(admin,'log/test'),{t:2,teks:'rewrite'}));
await assertFails(remove(ref(admin,'log/test')));
await assertFails(set(ref(player,'xms138/wallet/other'),{crown:true}));
await assertFails(set(ref(player,'xms138/wallet/alice'),{crown:true}));
console.log('18 emulator authorization checks passed; email privacy migration is not covered.');
}finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
