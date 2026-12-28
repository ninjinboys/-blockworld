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
    fighter() {}, login() {}, rememberDeck() {},
    btn: (id, label) => `${id}:${label}`,
    on: (id, fn) => handlers.set(id, fn),
    view(m, text) { c.mode = m; c.screen = text; c.viewRevision++; },
    panel(m, title, text) { c.view(m, title + text); },
    start(data) { c.s = data; c.saveOwner = c.user?.uid ?? 'guest'; c.mode = 'deck'; },
    parseSave: JSON.parse
  });
  vm.runInContext(between('function readGuest(){', 'function parseSave(') +
    between('function title(){', 'function login(){') +
    between('function save(){', 'function recoverCloud('), c);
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
