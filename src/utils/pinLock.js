// Optional app lock. The PIN is never stored: only a salted PBKDF2-SHA256 hash.
// IMPORTANT (be honest in the UI): this is a screen lock that stops casual access on a shared or lost phone.
// It does NOT encrypt the data in localStorage. For encryption at rest use the native secure storage described in SECURITY.md.
export const PIN_KEY = 'lunaflow_pin_v1';
export const PIN_PATTERN = /^\d{4,8}$/;
const ITERATIONS = 210_000;
const FREE_ATTEMPTS = 5;            // after this many wrong PINs, lock out with growing delays
const BASE_LOCKOUT_MS = 30_000;
const MAX_LOCKOUT_MS = 15 * 60_000;

const enc = new TextEncoder();
const toB64 = (u8) => btoa(String.fromCharCode(...u8));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const isPinLockSupported = () =>
  typeof window !== 'undefined' && typeof crypto !== 'undefined' && !!crypto.subtle && window.isSecureContext !== false;

function load() {
  try {
    const rec = JSON.parse(window.localStorage.getItem(PIN_KEY));
    if (rec && rec.v === 1 && typeof rec.salt === 'string' && typeof rec.hash === 'string' && Number.isInteger(rec.iterations)) return rec;
  } catch { /* ignore */ }
  return null;
}
const save = (rec) => { try { window.localStorage.setItem(PIN_KEY, JSON.stringify(rec)); } catch { /* ignore */ } };

async function derive(pin, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}
function equal(a, b) { // constant-time compare
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i += 1) d |= a[i] ^ b[i];
  return d === 0;
}

export const hasPin = () => load() !== null;
export const removePin = () => { try { window.localStorage.removeItem(PIN_KEY); } catch { /* ignore */ } };

export function pinProblem(pin) {
  if (!PIN_PATTERN.test(pin)) return 'Use 4 to 8 digits.';
  if (/^(\d)\1+$/.test(pin)) return 'Avoid repeating the same digit.';
  const up = '0123456789', down = '9876543210';
  if (up.includes(pin) || down.includes(pin)) return 'Avoid simple sequences like 1234.';
  return '';
}

export async function setPin(pin) {
  const problem = pinProblem(pin);
  if (problem) throw new Error(problem);
  if (!isPinLockSupported()) throw new Error('App lock needs a secure (HTTPS) connection.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(pin, salt, ITERATIONS);
  save({ v: 1, salt: toB64(salt), hash: toB64(hash), iterations: ITERATIONS, fails: 0, lockedUntil: 0 });
}

/** Returns { ok } or { ok:false, lockedMs } or { ok:false, remaining } */
export async function verifyPin(pin, now = Date.now()) {
  const rec = load();
  if (!rec) return { ok: true };
  if (rec.lockedUntil > now) return { ok: false, lockedMs: rec.lockedUntil - now };
  const candidate = PIN_PATTERN.test(pin) ? await derive(pin, fromB64(rec.salt), rec.iterations) : new Uint8Array(32);
  if (PIN_PATTERN.test(pin) && equal(candidate, fromB64(rec.hash))) {
    save({ ...rec, fails: 0, lockedUntil: 0 });
    return { ok: true };
  }
  const fails = (rec.fails || 0) + 1;
  let lockedUntil = 0, lockedMs = 0;
  if (fails >= FREE_ATTEMPTS) {
    lockedMs = Math.min(BASE_LOCKOUT_MS * 2 ** (fails - FREE_ATTEMPTS), MAX_LOCKOUT_MS);
    lockedUntil = now + lockedMs;
  }
  save({ ...rec, fails, lockedUntil });
  return lockedMs ? { ok: false, lockedMs } : { ok: false, remaining: FREE_ATTEMPTS - fails };
}
