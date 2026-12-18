// Generate only the candidate namespace. Validate writes at both sides of PATCH.
const fs=require('fs'),path='database.rules.json',file=JSON.parse(fs.readFileSync(path)),r=file.rules;
const admin=r.log['.read'];
const auth='auth != null',owner='auth.uid == $uid';
const fields=['uid','actor','name','kind','amount','balance','seq','id','time'];
const closed=keys=>({...Object.fromEntries(keys.map(k=>[k,{'.validate':true}])), '$other':{'.validate':false}});
const has=keys=>"newData.hasChildren(['"+keys.join("','")+"'])";
const n=k=>"newData.child('"+k+"').val()";
const equal=peer=>fields.map(k=>n(k)+" == "+peer+".child('"+k+"').val()").join(' && ');
const id=n('id'),uid=n('uid'),amount=n('amount'),kind=n('kind'),name=n('name');
const mirror="newData.parent().parent().child('entries').child("+id+")";
const balance="newData.parent().parent().child('balances').child("+uid+")";
const binding=['users','hosts'].map(k=>{
 const rec="root.child('config/"+k+"').child("+name+")";
 return "("+rec+".child('authUid').val() == $uid && "+rec+".child('nonaktif').val() != true)";
}).join(' || ');
const settings=['pause','chat','notice'];
const bounds=k=>"newData.child('"+k+"').isNumber() && "+n(k)+" % 1 == 0 && "+n(k)+" <= 1000000000";
// A minimum version change and its audit row must commit together.
// Keep admin identity outside the player-readable document.
const policy=['minCode','seq','id','time'];
const audit="newData.parent().child('updateAudit').child("+id+")";
const current="newData.parent().parent().child('update')";
const samePolicy=peer=>policy.map(k=>n(k)+" == "+peer+".child('"+k+"').val()").join(' && ');
r.xms155={
 update:{
  '.read':auth,'.write':admin+' && newData.exists()',
  '.validate':[has(policy),"newData.child('minCode').isNumber()",n('minCode')+' % 1 == 0',
   n('minCode')+' >= 0',n('minCode')+' <= 2100000000',n('time')+' == now',
   n('seq')+" == (data.exists() ? data.child('seq').val() + 1 : 1)",
   id+".matches(/^[a-f0-9-]{36}$/)","!root.child('xms155/updateAudit').child("+id+").exists()",
   samePolicy(audit)].join(' && '),...closed(policy)
 },
 updateAudit:{
  '.read':admin,'.indexOn':['seq'],
  '$id':{
   '.write':admin+" && !data.exists() && newData.exists()",
   '.validate':[has([...policy,'actor']),id+' == $id',n('actor')+' == auth.uid',samePolicy(current)].join(' && '),
   ...closed([...policy,'actor'])
  }
 },
 config:{
  '.read':auth,'.write':admin+' && newData.exists()',
  '.validate':has(settings)+" && newData.child('pause').isBoolean() && newData.child('chat').isBoolean() && newData.child('notice').isString() && "+n('notice')+".length <= 160",
  ...closed(settings)
 },
 balances:{
  '.read':admin,'.indexOn':['time'],
  '$uid':{
   '.read':auth+' && ('+owner+' || '+admin+')',
   '.write':auth+" && newData.exists() && (("+admin+" && "+kind+" == 'issue' && $uid != auth.uid) || ("+owner+" && "+kind+" == 'return'))",
   '.validate':[has(fields),uid+' == $uid',n('actor')+' == auth.uid',n('time')+' == now',
    id+".matches(/^[a-z0-9-]{36}$/)",name+".matches(/^[a-zA-Z0-9_-]{1,40}$/)",'('+binding+')',
    "!root.child('xms155/entries').child("+id+").exists()",bounds('balance'),n('balance')+' >= 0',
    bounds('amount'),amount+' > 0',bounds('seq'),n('seq')+" == (data.exists() ? data.child('seq').val() + 1 : 1)",
    n('balance')+" == (data.exists() ? data.child('balance').val() : 0) + ("+kind+" == 'issue' ? "+amount+" : 0 - "+amount+")",
    equal(mirror)].join(' && '),
   ...closed(fields)
  }
 },
 entries:{
  '.indexOn':['uid','time'],
  '.read':admin+" || (auth != null && query.orderByChild == 'uid' && query.equalTo == auth.uid && query.limitToLast != null && query.limitToLast <= 40)",
  '$tx':{
   '.read':auth+" && ("+admin+" || data.child('uid').val() == auth.uid)",
   '.write':auth+" && !data.exists() && newData.exists() && "+id+" == $tx && "+n('actor')+" == auth.uid",
   '.validate':has(fields)+" && "+uid+".matches(/^[a-zA-Z0-9_-]{1,128}$/) && "+equal(balance),
   ...closed(fields)
  }
 }
};
// V154 chat can still be read or deleted when the shared posting switch is off.
const chat=r.xms138.chat.$uid;
const pause=" && (!newData.exists() || root.child('xms155/config/chat').val() != false)";
if(!chat['.write'].endsWith(pause))chat['.write']='('+chat['.write']+')'+pause;
fs.writeFileSync(path,JSON.stringify(file,null,2)+'\n');
