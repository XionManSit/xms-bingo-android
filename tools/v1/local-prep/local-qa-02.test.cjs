'use strict';
// P0 synthetic contract model only. No runtime code, endpoints or real identities.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash } = require('node:crypto');
const { profile, records, sources } = require('./fixtures.cjs');

const id = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(x);
const number = x => Number.isSafeInteger(x) && x >= 0;
const plain = x => x !== null && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype;
const requireThat = (ok, code) => { if (!ok) throw Error(code); };
const clone = structuredClone;
const now = 1000;
const owner = { uid: 'qa_uid_a', project: 'qa_project', issuer: 'qa_issuer', audience: 'qa_project', signatureValid: true, expires: 1100, authTime: 800, active: true, revoked: false, disabled: false, role: 'player' };
const viewer = { ...owner, uid: 'qa_uid_b' };
const admin = { ...owner, uid: 'qa_admin', role: 'admin' };
const staff = { ...owner, uid: 'qa_staff', role: 'moderator', scope: 'profile-review' };
const verify = a => {
  requireThat(plain(a) && id(a.uid) && a.project === 'qa_project' && a.issuer === 'qa_issuer' &&
    a.audience === 'qa_project' && a.signatureValid === true && number(a.expires) && a.expires > now &&
    number(a.authTime) && a.authTime <= now && a.active === true && a.revoked === false && a.disabled === false, 'session');
  return a.uid;
};
const requireAdmin = a => {
  verify(a);
  requireThat(a.role === 'admin' && now - a.authTime <= 300, 'admin/reauth');
};

function publicDto(a, r, blocked = new Set()) {
  const uid = verify(a);
  requireThat(plain(r) && id(r.firebaseUid) && !blocked.has(uid + '/' + r.firebaseUid) &&
    !blocked.has(r.firebaseUid + '/' + uid), 'profile unavailable');
  requireThat(['publicId','username','avatar','frame','title'].every(k => id(r[k])) && number(r.level) &&
    plain(r.visibility) && ['rank','stats','records'].every(k => typeof r.visibility[k] === 'boolean'), 'malformed');
  const result = Object.fromEntries(['publicId','username','avatar','frame','title','level'].map(k => [k,r[k]]));
  if (r.visibility.rank) {
    requireThat(number(r.rank), 'malformed'); result.rank = r.rank;
  }
  if (r.visibility.stats) {
    requireThat(plain(r.stats) && number(r.stats.wins), 'malformed'); result.stats = { wins: r.stats.wins };
  }
  if (r.visibility.records) {
    requireThat(plain(r.records) && number(r.records.bestScore), 'malformed'); result.records = { bestScore: r.records.bestScore };
  }
  return result;
}
function privateDto(a, r, purpose, audit) {
  const uid = verify(a);
  if (uid === r.firebaseUid) return { email:r.email, balance:r.balance };
  // Proposed narrow review-only example, not an approved staff permissions matrix.
  requireThat(a.role === 'moderator' && a.scope === 'profile-review' && purpose === 'qa_case' && Array.isArray(audit), 'forbidden');
  audit.push({ actor:uid, caseId:purpose, action:'private-profile-review' });
  return { username:r.username };
}
function patch(a, r, input) {
  requireThat(verify(a) === r.firebaseUid, 'forbidden');
  requireThat(plain(input) && Object.keys(input).length === 2 && Object.hasOwn(input,'version') &&
    Object.hasOwn(input,'changes') && number(input.version) && plain(input.changes), 'patch');
  requireThat(input.version === r.version, 'conflict');
  const entries = Object.entries(input.changes);
  requireThat(entries.length > 0 && entries.every(([k,v]) => ['username','avatar'].includes(k) && id(v)), 'patch');
  return { ...r, ...input.changes, version:r.version + 1 };
}

test('QA02 DTO rejects malformed public scalar types, no sensitive object escape', () => {
  for (const key of ['publicId','username','avatar','frame','title','level','rank']) {
    for (const x of [null, [], {}, { email:'qa_secret' }, true, undefined, Infinity, -1, 1.5]) {
      assert.throws(() => publicDto(viewer,{ ...profile,[key]:x }), /malformed/);
    }
  }
  assert.throws(() => publicDto(viewer,{ ...profile,level:'4' }), /malformed/);
  assert.equal(publicDto(viewer,profile).level,4);
});
test('QA02 malformed nested DTO and visibility fail closed', () => {
  for (const x of [null,[],{},'true',true,{rank:1,stats:true,records:false}]) {
    assert.throws(() => publicDto(viewer,{...profile,visibility:x}), /malformed/);
  }
  for (const x of [null,[],{},'2',{wins:'2'},{wins:{deviceId:'qa_secret'}},{wins:-1}]) {
    assert.throws(() => publicDto(viewer,{...profile,stats:x}), /malformed/);
  }
  const visible = {...profile,visibility:{rank:true,stats:true,records:true}};
  for (const x of [null,[],{},'8',{bestScore:{token:'qa_secret'}},{bestScore:1.5}]) {
    assert.throws(() => publicDto(viewer,{...visible,records:x}), /malformed/);
  }
  assert.deepEqual(publicDto(viewer,visible).records,{bestScore:8});
  assert.deepEqual(publicDto(viewer,profile).stats,{wins:2});
});
test('QA02 public lookup and search both reject either direction of block', () => {
  const search = (a,block) => [profile].flatMap(r => {
    try { return [publicDto(a,r,block)]; } catch { return []; }
  });
  for (const pair of ['qa_uid_a/qa_uid_b','qa_uid_b/qa_uid_a']) {
    const blocks = new Set([pair]);
    assert.throws(() => publicDto(viewer,profile,blocks),/profile unavailable/);
    assert.deepEqual(search(viewer,blocks),[]);
  }
  assert.equal(search(viewer,new Set()).length,1);
});
test('QA02 dummy auth denies wrong audience, issuer, project, expiry, revoked and unknown status', () => {
  for (const [k,v] of [['uid',''],['project','other'],['issuer','other'],['audience','other'],
    ['signatureValid',false],['expires',now],['expires','1100'],['authTime',now+1],['active',false],
    ['disabled',true],['revoked',true],['revoked',undefined],['disabled',undefined]]) {
    assert.throws(() => publicDto({...viewer,[k]:v},profile), /session/);
  }
  assert.equal(publicDto(viewer,profile).publicId,profile.publicId);
});
test('QA02 synthetic admin reauth 300/301 seconds, role and refresh do not bypass', () => {
  requireAdmin({...admin,authTime:now-300});
  assert.throws(() => requireAdmin({...admin,authTime:now-301,expires:now+999}),/reauth/);
  assert.throws(() => requireAdmin({...admin,role:'moderator'}),/reauth/);
  assert.throws(() => requireAdmin({...admin,revoked:true}),/session/);
});
test('QA02 private staff access defaults deny, scoped review audited and redacted', () => {
  const audit=[];
  assert.deepEqual(privateDto(owner,profile,null,audit),{email:profile.email,balance:23});
  for (const a of [viewer,admin,{...staff,scope:undefined},{...staff,scope:'unrelated'}]) {
    assert.throws(() => privateDto(a,profile,'qa_case',audit),/forbidden/);
  }
  assert.throws(() => privateDto(staff,profile,'wrong',audit),/forbidden/);
  assert.deepEqual(audit,[]);
  assert.deepEqual(privateDto(staff,profile,'qa_case',audit),{username:profile.username});
  assert.deepEqual(audit,[{actor:'qa_staff',caseId:'qa_case',action:'private-profile-review'}]);
  assert.ok(!/email|balance|device|token|transaction/.test(JSON.stringify(audit)));
});
test('QA02 PATCH optimistic version, unauthorized fields and owner mismatch leave original intact', () => {
  const prior={...profile,version:7};
  const before=clone(prior);
  const next=patch(owner,prior,{version:7,changes:{username:'qa_next'}});
  assert.equal(next.version,8);
  assert.throws(() => patch(owner,next,{version:7,changes:{avatar:'qa_late'}}),/conflict/);
  assert.throws(() => patch(viewer,prior,{version:7,changes:{username:'qa_wrong'}}),/forbidden/);
  for (const changes of [[],{}, {role:'admin'},{balance:999},{username:{email:'qa_secret'}}]) {
    assert.throws(() => patch(owner,prior,{version:7,changes}),/patch/);
  }
  assert.deepEqual(prior,before);
  assert.equal(next.username,'qa_next');
});

function planMapping(mappings, incoming, committed) {
  const byUid=new Map(), bySource=new Map(), quarantine=new Set();
  for (const m of mappings) {
    if (!plain(m) || !id(m.uid) || !id(m.sourceId)) { quarantine.add('invalid-mapping'); continue; }
    if (bySource.has(m.sourceId)) { quarantine.add(m.sourceId); quarantine.add(bySource.get(m.sourceId)); quarantine.add(m.uid); }
    bySource.set(m.sourceId,m.uid);
    if (byUid.has(m.uid) && byUid.get(m.uid) !== m.sourceId) quarantine.add(m.uid);
    byUid.set(m.uid,m.sourceId);
  }
  for (const r of incoming) if (!plain(r) || !id(r.uid) || !bySource.has(r.sourceId) ||
      bySource.get(r.sourceId) !== r.uid) quarantine.add('unmapped-record');
  // Conservative proposed quarantine: no partial import or automatic merge.
  if (quarantine.size) return { status:'quarantine', refs:[...quarantine].sort(), committed };
  return {status:'ready-for-reconciliation',refs:[],committed};
}
test('QA02 multiple legacy sources map to same UID: entire batch quarantined, no overwrite', () => {
  const already=new Map([['existing',{uid:'qa_uid_a',coins:1}]]);
  const before=clone(already);
  const m=[...sources,{sourceId:'qa_legacy_c',uid:'qa_uid_a'}];
  const r=[...records,{...records[0],sourceId:'qa_legacy_c'}];
  for (const mappings of [m,[...m].reverse()]) {
    const out=planMapping(mappings,r,already);
    assert.equal(out.status,'quarantine');
    assert.ok(out.refs.includes('qa_uid_a'));
    assert.deepEqual(out.committed,before);
  }
  assert.equal(planMapping(sources,records,already).status,'ready-for-reconciliation');
  assert.deepEqual(already,before);
});
test('QA02 ambiguous source, orphan and missing UID quarantine without mutation', () => {
  for (const [m,r] of [[ [...sources,{...sources[0],uid:'qa_uid_b'}],records],
    [sources,[{...records[0],sourceId:'qa_missing'}]],[sources,[{...records[0],uid:undefined}]]]) {
    const committed=new Map();
    assert.equal(planMapping(m,r,committed).status,'quarantine');
    assert.equal(committed.size,0);
  }
});

// Simplified journal and snapshot in memory, modeling generic dummy counters only.
const digest = body => createHash('sha256').update(JSON.stringify(body)).digest('hex');
const zero = () => ({ watermark:0, rows:[] });
function replay(base, entries) {
  const result=clone(base);
  for (const item of entries) {
    requireThat(plain(item) && id(item.id) && id(item.uid) && number(item.seq) &&
      ['available','reserved','exp','points'].every(k => number(item[k])), 'entry');
    const prior=result.rows.find(x => x.id === item.id);
    if (prior) {
      requireThat(digest(prior) === digest(item),'replay conflict');
      continue;
    }
    requireThat(item.seq === result.watermark+1,'watermark gap');
    result.rows.push(clone(item)); result.watermark=item.seq;
  }
  return result;
}
function snapshot(state) {
  const body={schema:1,state:clone(state)};
  return {body,sha256:digest(body)};
}
function restore(s) {
  requireThat(plain(s) && plain(s.body) && s.body.schema===1 &&
    digest(s.body)===s.sha256,'snapshot integrity');
  const expected=replay(zero(),s.body.state.rows);
  requireThat(expected.watermark===s.body.state.watermark &&
    expected.rows.length===s.body.state.rows.length,'snapshot watermark');
  return expected;
}
const e1={id:'qa_event_1',uid:'qa_uid_a',seq:1,available:10,reserved:2,exp:30,points:3};
const e2={id:'qa_event_2',uid:'qa_uid_b',seq:2,available:4,reserved:1,exp:5,points:1};
const e3={id:'qa_event_3',uid:'qa_uid_a',seq:3,available:7,reserved:0,exp:8,points:2};
function summarize(state) {
  const totals={};
  for (const r of state.rows) {
    const t=totals[r.uid]??=[0,0,0,0];
    ['available','reserved','exp','points'].forEach((k,i)=>{t[i]+=r[k];});
  }
  return totals;
}
function mutate(store, writer, epoch, entry, crash) {
  requireThat(store.writer===writer && store.epoch===epoch && writer!==null,'fence');
  const draft=replay(store.state,[entry]);
  if (crash==='before-commit') throw Error('crash before commit');
  store.state=draft;
  if (crash==='after-commit') throw Error('crash after commit');
}
function fence(store, writer) { store.writer=writer; store.epoch++; }
function rollback(store, base, after, reverseMappingOK) {
  fence(store,null);
  requireThat(reverseMappingOK===true,'reverse mapping blocked');
  const restored=replay(restore(base),after);
  requireThat(digest(restored)===digest(store.state),'reconciliation');
  store.state=restored;
  fence(store,'legacy');
}
test('QA02 restore checksum, watermark and per-UID aggregates match; tamper rejected', () => {
  const original=replay(zero(),[e1,e2]);
  const backup=snapshot(original);
  const restored=restore(backup);
  assert.deepEqual(restored,original);
  assert.deepEqual(summarize(restored),{qa_uid_a:[10,2,30,3],qa_uid_b:[4,1,5,1]});
  const corrupt=clone(backup); corrupt.body.state.rows[0].available++;
  assert.throws(()=>restore(corrupt),/integrity/);
  const wrong=clone(backup); wrong.body.state.watermark=3; wrong.sha256=digest(wrong.body);
  assert.throws(()=>restore(wrong),/watermark/);
  assert.throws(()=>restore({...backup,body:{...backup.body,schema:2}}),/integrity/);
});
test('QA02 watermark final delta requires contiguous sequence and identical replay', () => {
  const base=restore(snapshot(replay(zero(),[e1])));
  assert.throws(()=>replay(base,[e3]),/gap/);
  const result=replay(base,[e2,e3]);
  assert.equal(result.watermark,3);
  assert.deepEqual(replay(result,[e2,e3]),result);
  assert.throws(()=>replay(result,[{...e2,available:999}]),/conflict/);
  assert.deepEqual(base,replay(zero(),[e1]));
});
test('QA02 crash before commit leaves original; after commit retry exactly once', () => {
  const store={writer:'legacy',epoch:1,state:replay(zero(),[e1])};
  const before=clone(store.state);
  assert.throws(()=>mutate(store,'legacy',1,e2,'before-commit'),/crash/);
  assert.deepEqual(store.state,before);
  assert.throws(()=>mutate(store,'legacy',1,e2,'after-commit'),/crash/);
  mutate(store,'legacy',1,e2);
  assert.equal(store.state.rows.length,2);
  assert.deepEqual(summarize(store.state),{qa_uid_a:[10,2,30,3],qa_uid_b:[4,1,5,1]});
});
test('QA02 fence epoch disables old/stale writers and read-only phase', () => {
  const store={writer:'legacy',epoch:1,state:replay(zero(),[e1])};
  fence(store,null);
  assert.throws(()=>mutate(store,'legacy',1,e2),/fence/);
  assert.throws(()=>mutate(store,'v1',2,e2),/fence/);
  fence(store,'v1');
  assert.throws(()=>mutate(store,'legacy',3,e2),/fence/);
  assert.throws(()=>mutate(store,'v1',2,e2),/fence/);
  mutate(store,'v1',3,e2);
  assert.equal(store.state.rows.length,2);
});
test('QA02 rollback before V1 mutation reopens only legacy with new epoch', () => {
  const store={writer:'legacy',epoch:1,state:replay(zero(),[e1])};
  const backup=snapshot(store.state);
  fence(store,null); fence(store,'v1');
  rollback(store,backup,[],true);
  assert.equal(store.writer,'legacy');
  assert.equal(store.epoch,5);
  assert.throws(()=>mutate(store,'legacy',1,e2),/fence/);
  assert.throws(()=>mutate(store,'v1',3,e2),/fence/);
  mutate(store,'legacy',5,e2);
  assert.equal(store.state.watermark,2);
});
test('QA02 rollback after mutation replays original IDs and reconciles all counters', () => {
  const store={writer:'v1',epoch:3,state:replay(zero(),[e1,e2,e3])};
  const backup=snapshot(replay(zero(),[e1]));
  const prior=clone(store.state);
  rollback(store,backup,[e2,e3,e3],true);
  assert.deepEqual(store.state,prior);
  assert.deepEqual(summarize(store.state),{qa_uid_a:[17,2,38,5],qa_uid_b:[4,1,5,1]});
  assert.equal(store.writer,'legacy');
  assert.throws(()=>mutate(store,'v1',3,e3),/fence/);
  mutate(store,'legacy',5,e3);
  assert.equal(store.state.rows.length,3);
});
test('QA02 rollback with unresolved reverse mapping or missing event stays read-only', () => {
  for (const [delta,allowed] of [[[e2],true],[[e2,e3],false]]) {
    const store={writer:'v1',epoch:3,state:replay(zero(),[e1,e2,e3])};
    const before=clone(store.state);
    assert.throws(()=>rollback(store,snapshot(replay(zero(),[e1])),delta,allowed),/reconciliation|mapping/);
    assert.equal(store.writer,null);
    assert.deepEqual(store.state,before);
    assert.throws(()=>mutate(store,'legacy',store.epoch,e3),/fence/);
  }
});
