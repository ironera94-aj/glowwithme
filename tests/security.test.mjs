// Run: node tests/security.test.mjs   (Node 20+)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// minimal browser globals for pinLock.js
const store = new Map();
globalThis.window = { isSecureContext: true, localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i], get length() { return store.size; } } };

const S = await import('../src/utils/sanitize.js');
const P = await import('../src/utils/pinLock.js');
const { resolveDataFile } = await import('../devData.js');
const { buildCsp, injectCsp } = await import('../csp.js');
const { clearAllAppData } = await import('../src/utils/appData.js');
let n = 0; const test = async (name, fn) => { await fn(); n += 1; console.log('PASS -', name); };
const DEF = { name: '', age: '', heightCm: '', weightKg: '', focus: 'Balanced Routine', stepGoal: 6000, waterGoalMl: 2200 };

// ---------------- sanitize ----------------
await test('profile: garbage / wrong types fall back to safe defaults', () => {
  for (const bad of [null, 'x', 5, [], { name: { a: 1 }, age: 'abc', stepGoal: 'NaN', focus: '<script>' }]) {
    const p = S.sanitizeProfile(DEF)(bad);
    assert.equal(typeof p.name, 'string'); assert.equal(p.age, ''); assert.equal(p.stepGoal, 6000); assert.equal(p.focus, 'Balanced Routine');
  }
});
await test('profile: limits enforced (name length, caps, goals)', () => {
  const p = S.sanitizeProfile(DEF)({ name: 'A'.repeat(500), age: '999', heightCm: '9999', weightKg: '60.55', stepGoal: 9e9, waterGoalMl: -5 });
  assert.equal(p.name.length, 40); assert.equal(p.age, '110'); assert.equal(p.heightCm, '250'); assert.equal(p.stepGoal, 50000); assert.equal(p.waterGoalMl, 500);
  assert.equal(p.weightKg, '60.5'); // extra decimal places are trimmed
});
await test('profile: keeps in-progress typing like "60." and "1"', () => {
  assert.equal(S.sanitizeProfile(DEF)({ weightKg: '60.' }).weightKg, '60.'); assert.equal(S.sanitizeProfile(DEF)({ age: '1' }).age, '1');
});
await test('profile: control characters stripped from name', () => assert.equal(S.sanitizeProfile(DEF)({ name: 'A\u0000B\u001fC' }).name, 'ABC'));
await test('reminders: bad times / labels replaced from defaults, unknown keys dropped', () => {
  const D = { water: { label: 'Drink Water', time: '10:00', enabled: true } };
  const r = S.sanitizeReminders(D)({ water: { label: '<img onerror=x>', time: '25:99', enabled: 'yes' }, evil: { time: '10:00' } });
  assert.deepEqual(r, { water: { label: 'Drink Water', time: '10:00', enabled: true } });
});
await test('step/water logs: invalid entries dropped, numbers bounded, wrong shapes survive', () => {
  const f = S.sanitizeEntriesByDay('steps', 100000, { sources: ['manual', 'device'] });
  const out = f({ '2026-12-07': [{ id: 'a', steps: 500, source: 'device', timestamp: '2026-12-07T10:00:00Z' }, { steps: -4 }, { steps: 1e12 }, 'x', null, { steps: 'abc' }], 'not-a-date': [{ steps: 5 }], '2026-12-08': 'oops' });
  assert.deepEqual(Object.keys(out), ['2026-12-07']); assert.equal(out['2026-12-07'].length, 1); assert.equal(out['2026-12-07'][0].steps, 500);
  assert.deepEqual(f('string'), {}); assert.deepEqual(f([1]), {});
});
await test('logs: per-day entry cap', () => {
  const big = Array.from({ length: 5000 }, () => ({ amount: 100 }));
  assert.equal(S.sanitizeEntriesByDay('amount', 3000)({ '2026-12-07': big })['2026-12-07'].length, 500);
});
await test('yoga log / checklists / flags / theme / meal day', () => {
  assert.deepEqual(S.sanitizeYogaByDay({ '2026-12-07': [{ poseId: 'x', poseName: 'N' }, { poseName: 'no id' }, 5] })['2026-12-07'].map((e) => e.poseId), ['x']);
  assert.deepEqual(S.sanitizeBoolMap()({ a: 1, b: true, ['k'.repeat(300)]: true }), { a: false, b: true });
  assert.deepEqual(S.sanitizeCompletedMeals({ 'day-1': { breakfast: true, 'x y': true }, evil: { a: true }, 'day-2': 'no' }), { 'day-1': { breakfast: true } });
  assert.equal(S.sanitizeTheme('<b>'), 'system'); assert.equal(S.sanitizeMealDay('abc'), 1); assert.equal(S.sanitizeMealDay(9999), 60);
});
await test('custom meal plan: valid kept & text truncated, invalid or huge rejected', () => {
  const meal = (t) => ({ title: t, description: 'd', portion: 'p' });
  const plan = { days: [{ day: 1, breakfast: meal('T'.repeat(500)), lunch: meal('L'), eveningSnack: meal('S'), dinner: meal('D') }], groceryList: ['a'] };
  const out = S.sanitizeCustomMealPlan(plan); assert.equal(out.days[0].breakfast.title.length, 80); assert.equal(out.days[0].dinner.title, 'D');
  assert.equal(S.sanitizeCustomMealPlan({ days: 'no' }), null); assert.equal(S.sanitizeCustomMealPlan({ days: [] }), null);
  assert.equal(S.sanitizeCustomMealPlan({ days: Array.from({ length: 61 }, (_, i) => ({ day: i + 1 })) }), null);
  assert.equal(S.sanitizeCustomMealPlan({ ...plan, junk: 'x'.repeat(400000) }), null);
  assert.equal(S.sanitizeMealPlanOrNull(null), null);
});

// ---------------- PIN lock ----------------
await test('pin: weak PINs rejected', () => {
  for (const p of ['123', '1234', '4321', '1111', '123456', '12ab', '123456789']) assert.ok(P.pinProblem(p), p);
  assert.equal(P.pinProblem('4829'), '');
});
await test('pin: stored only as salted hash (PIN not in storage), correct PIN unlocks, wrong PIN does not', async () => {
  await P.setPin('4829');
  const raw = store.get(P.PIN_KEY); assert.ok(raw && !raw.includes('4829')); assert.ok(P.hasPin());
  assert.deepEqual(await P.verifyPin('4829'), { ok: true });
  const bad = await P.verifyPin('0000'); assert.equal(bad.ok, false); assert.equal(bad.remaining, 4);
});
await test('pin: two users with the same PIN get different salts/hashes', async () => {
  await P.setPin('4829'); const a = JSON.parse(store.get(P.PIN_KEY)); await P.setPin('4829'); const b = JSON.parse(store.get(P.PIN_KEY));
  assert.notEqual(a.salt, b.salt); assert.notEqual(a.hash, b.hash);
});
await test('pin: lockout after 5 wrong tries, grows, and even the right PIN is refused while locked', async () => {
  await P.setPin('4829'); const t0 = 1_000_000;
  let r; for (let i = 0; i < 5; i++) r = await P.verifyPin('0001', t0);
  assert.equal(r.ok, false); assert.equal(r.lockedMs, 30000);
  const during = await P.verifyPin('4829', t0 + 10_000); assert.equal(during.ok, false); assert.ok(during.lockedMs > 0);
  const after = await P.verifyPin('0001', t0 + 31_000); assert.equal(after.lockedMs, 60000); // second lockout is longer
  const ok = await P.verifyPin('4829', t0 + 31_000 + 61_000); assert.equal(ok.ok, true);
  assert.equal(JSON.parse(store.get(P.PIN_KEY)).fails, 0); // reset on success
});
await test('pin: non-digit input never unlocks; no PIN set means no lock', async () => {
  await P.setPin('4829'); assert.equal((await P.verifyPin("' OR 1=1")).ok, false);
  P.removePin(); assert.equal(P.hasPin(), false); assert.deepEqual(await P.verifyPin('x'), { ok: true });
});
await test('pin: refuses to run in an insecure context', async () => {
  window.isSecureContext = false; assert.equal(P.isPinLockSupported(), false); await assert.rejects(() => P.setPin('4829')); window.isSecureContext = true;
});
await test('clearAllAppData removes every lunaflow_ key (and the PIN) but leaves other sites’ keys', async () => {
  store.clear(); store.set('lunaflow_profile', '{}'); store.set('lunaflow_pin_v1', '{}'); store.set('other_app', 'keep');
  clearAllAppData(); assert.deepEqual([...store.keys()], ['other_app']);
});

// ---------------- dev data server path guard ----------------
await test('devData: blocks traversal, encoded traversal, sibling-prefix dirs, absolute paths, NUL bytes', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dd-')); const data = path.join(root, 'data'); const sib = path.join(root, 'data-secrets');
  fs.mkdirSync(data); fs.mkdirSync(sib); fs.writeFileSync(path.join(data, 'ok.json'), '{}'); fs.writeFileSync(path.join(sib, 'secret.txt'), 's'); fs.writeFileSync(path.join(root, 'package.json'), '{}');
  assert.equal(resolveDataFile(data, '/ok.json'), path.join(data, 'ok.json'));
  assert.equal(resolveDataFile(data, '/ok.json?x=1'), path.join(data, 'ok.json'));
  for (const bad of ['/../package.json', '/../data-secrets/secret.txt', '/%2e%2e/package.json', '/..%2fpackage.json', '/..\\package.json', '//etc/passwd', '/ok.json%00.png', '/%zz', '/', '/nope.json'])
    assert.equal(resolveDataFile(data, bad), null, bad);
});

// ---------------- CSP ----------------
await test('csp: strict policy, inline scripts only by hash, idempotent', () => {
  const html = '<!doctype html><html><head><title>x</title><script>console.log(1)</script><script type="module" src="a.js"></script></head><body></body></html>';
  const out = injectCsp(html); const csp = buildCsp(html);
  assert.ok(out.includes('Content-Security-Policy')); assert.ok(csp.includes("script-src 'self' 'sha256-")); assert.ok(!csp.includes("'unsafe-eval'"));
  assert.ok(!/script-src[^;]*unsafe-inline/.test(csp)); assert.ok(csp.includes("object-src 'none'")); assert.ok(csp.includes("connect-src 'self'"));
  assert.equal(csp.match(/sha256-/g).length, 1); assert.equal(injectCsp(out), out);
  assert.ok(out.indexOf('Content-Security-Policy') < out.indexOf('<script'));
});
console.log(`\n${n} tests passed`);
