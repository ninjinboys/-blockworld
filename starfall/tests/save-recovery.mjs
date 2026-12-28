import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Execute production functions; storage/UI/Firestore are controlled doubles.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const between = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
function harness() {
  const values = new Map(), handlers = new Map();
  let denied = false, full = false;
  const storage = {
    getItem(k) { if (denied) throw Error('SecurityError'); return values.get(k) ?? null; },
    setItem(k, v) { if (denied || full) throw Error('QuotaExceededError'); values.set(k, v); },
    removeItem(k) { if (denied) throw Error('SecurityError'); values.delete(k); }
  };
  Object.defineProperty(storage, 'starfall', {
    get() { return storage.getItem('starfall'); },
    set(v) { storage.setItem('starfall', v); }
  });
  const c = vm.createContext({
    localStorage: storage, s: null, user: null, saveOwner: null, seq: 0,
    dirty: false, mode: '', sync: '', ship: {}, queue: Promise.resolve(),
    docRef: 'pilot-A', fs: null, viewRevision: 0,
    fighter() {}, login() {}, rememberDeck() {}, esc: String,
    btn: (id, label) => `${id}:${label}`,
    on: (id, fn) => handlers.set(id, fn),
    view(m, text) { c.mode = m; c.screen = text; c.viewRevision++; },
    panel(m, title, text) { c.view(m, title + text); },
    start(data) { c.s = data; c.saveOwner = c.user?.uid ?? 'guest'; c.mode = 'deck'; },
    scripts: [Array(30),Array(30),Array(30)], chapterMissions:()=>Array(4), parseSave: raw=>{const d=JSON.parse(raw);return d?{f:0,...d}:d}
  });
  vm.runInContext(between('function readGuest(){', 'function parseSave(') +
    between('function title(){', 'function login(){') +
    between('function save(){', 'function start(data){'), c);
  return { c, values, handlers, deny(v) { denied = v; }, fill(v) { full = v; } };
}

const h = harness();
h.deny(true);
assert.doesNotThrow(() => h.c.title(), 'storage denial must not prevent title rendering');
assert.equal(h.c.mode, 'title');
assert.match(h.c.screen, /端末保存を確認できません/);
h.handlers.get('local')();
assert.equal(h.c.mode, 'save-error');
assert.equal(h.c.s, null);
h.deny(false);
h.c.title();
assert.match(h.c.screen, /ゲストで遊ぶ/);
h.values.set('starfall', '{broken');
h.c.title();
assert.match(h.c.screen, /端末セーブから続ける/);
h.handlers.get('local')();
assert.equal(h.c.mode, 'save-error');
assert.equal(h.values.get('starfall'), '{broken');
h.values.set('starfall', JSON.stringify({ coins: 12 }));
h.c.title(); h.handlers.get('local')();
assert.equal(h.c.s.coins, 12);
h.fill(true); h.c.save();
assert.match(h.c.sync, /保存容量/);
assert.equal(JSON.parse(h.values.get('starfall')).coins, 12);

const q = harness(), writes = [], pending = [];
Object.assign(q.c, { user: { uid: 'A' }, saveOwner: 'A', s: { coins: 1 }, mode: 'deck',
  fs: { setDoc(ref, payload) { writes.push({ ref, payload }); return new Promise((resolve, reject) => pending.push({ resolve, reject })); } }
});
q.c.save(); const first = q.c.queue;
await new Promise(setImmediate);
q.c.s.coins = 2; q.c.save(); const second = q.c.queue;
assert.equal(writes.length, 1, 'writes must serialize');
pending[0].resolve(); await first; await new Promise(setImmediate);
assert.equal(JSON.parse(q.values.get('starfall-backup:A')).coins, 2, 'old success must preserve newer backup');
assert.equal(writes.length, 2);
pending[1].reject(Error('offline')); await second;
assert.match(q.c.sync, /端末に退避/);
assert.equal(JSON.parse(q.values.get('starfall-backup:A')).coins, 2);
q.c.save(); const retry = q.c.queue;
await new Promise(setImmediate);
pending[2].resolve(); await retry;
assert.equal(q.values.has('starfall-backup:A'), false);
assert.equal(q.c.sync, 'クラウド保存済');
q.fill(true); q.c.save(); const failed = q.c.queue;
await new Promise(setImmediate);
pending[3].reject(Error('offline')); await failed;
assert.match(q.c.sync, /画面を閉じずに再試行/);
console.log('PASS: storage denial, corrupt guest protection, save ordering, pending backup retention and retry (doubles; no Firebase/browser)');

for (const choice of ['remote', 'backup']) {
  for (const transition of ['title', 'account', 'new-recovery']) {
    const r = harness();
    r.c.user = {uid:'A'};
    r.values.set('starfall-backup:A', JSON.stringify({f:0,name:'pending',coins:9}));
    r.c.recoverCloud({f:0,name:'remote',coins:3}, r.c.user);
    const stale = r.handlers.get(choice);
    if (transition === 'title') r.c.title();
    if (transition === 'account') r.c.user = {uid:'B'};
    if (transition === 'new-recovery') r.c.recoverCloud({f:0,name:'new',coins:5},r.c.user);
    const prior = r.values.get('starfall-backup:A'), mode = r.c.mode;
    stale();
    assert.equal(r.c.s, null, 'stale recovery must not activate another session');
    assert.equal(r.c.mode, mode);
    assert.equal(r.values.get('starfall-backup:A'), prior);
  }
}
for (const choice of ['remote', 'backup']) {
  const r = harness(), writes = [];
  r.c.user = {uid:'A'};
  r.c.fs = {setDoc:async(ref,payload)=>writes.push(payload)};
  r.values.set('starfall-backup:A',JSON.stringify({f:0,name:'pending',coins:9}));
  r.c.recoverCloud({f:0,name:'remote',coins:3},r.c.user);
  r.handlers.get(choice)(); await r.c.queue;
  assert.equal(r.c.s.coins,choice==='remote'?3:9);
  assert.equal(writes.length,choice==='remote'?0:1);
}
console.log('PASS: recovery selection rejects stale views/accounts and accepts current choices');

const compare = harness();
compare.c.user = {uid:'A'};
compare.values.set('starfall-backup:A',JSON.stringify({f:0,name:'same',coins:20,chapter:0,mission:3}));
compare.c.recoverCloud({f:0,name:'same',coins:20,chapter:0,mission:0},compare.c.user);
assert.match(compare.c.screen,/第1章　章内任務 0\/4 完了/);
assert.match(compare.c.screen,/第1章　章内任務 3\/4 完了/);
assert.match(compare.c.screen,/日時不明（旧記録）/);
compare.c.recoverCloud({f:0,name:'end',coins:20,chapter:30,mission:0,savedAt:Date.UTC(2026,11,29)},compare.c.user);
assert.match(compare.c.screen,/本編クリア/);
assert.match(compare.c.screen,/2026/);
compare.c.recoverCloud(null,compare.c.user);
assert.match(compare.c.screen,/クラウドの記録<span>未開始/);
console.log('PASS: recovery distinguishes chapter missions, ending, old timestamps and absent cloud save');

 // Use production chapter tables and mission-list function for all factions.
const all = harness();
vm.runInContext(between('const scripts=[', 'const weapons=') +
 between('const missionPlans=', 'const missionNames=') +
 "const crossroads={},missionNames=[],missionBriefs=[],missionDebriefs=[];const openingMission=(f,ch,i,m)=>m;" +
 between('function chapterMissions(f,ch){', 'function operationList(){'), all.c);
all.c.user={uid:'A'};
let chapters=0, missionStates=0;
for(let f=0;f<3;f++){
 for(let ch=0;ch<30;ch++){
  const count=all.c.chapterMissions(f,ch).length;
  assert.ok(count>=4&&count<=6);
  for(let mission=0;mission<count;mission++){
   const data={f,name:'pilot',chapter:ch,mission,coins:20};
   all.values.set('starfall-backup:A',JSON.stringify({...data,coins:21}));
   all.c.recoverCloud(data,all.c.user);
   assert.ok(all.c.screen.includes('第'+(ch+1)+'章　章内任務 '+mission+'/'+count+' 完了'));
   assert.equal(all.c.s,null,'displaying progress must not start or advance a save');
   missionStates++;
  }
  chapters++;
 }
}
assert.equal(chapters,90);assert.equal(missionStates,405);
console.log('PASS: real chapter tables and mission-list function: 90 chapters, 405 saved mission positions; no combat simulation');
