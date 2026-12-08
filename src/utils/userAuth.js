const USER_PASS_KEY = 'lunaflow_user_pass_v1';

const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) =>
  new Uint8Array((hex.match(/.{2}/g) || []).map((b) => parseInt(b, 16)));

async function deriveHash(password, salt) {
  const key = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await window.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 120_000, hash: 'SHA-256' },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
}

export function hasUserPassword() {
  try {
    return Boolean(window.localStorage.getItem(USER_PASS_KEY));
  } catch {
    return false;
  }
}

export async function setUserPassword(password) {
  const cleaned = String(password || '').trim();
  if (cleaned.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const hash = await deriveHash(cleaned, salt);
  window.localStorage.setItem(
    USER_PASS_KEY,
    JSON.stringify({ salt: toHex(salt), hash })
  );
}

export async function verifyUserPassword(password) {
  try {
    const raw = window.localStorage.getItem(USER_PASS_KEY);
    if (!raw) return true;
    const rec = JSON.parse(raw);
    if (!rec?.salt || !rec?.hash) return true;
    const actual = await deriveHash(String(password || '').trim(), fromHex(rec.salt));
    return actual === rec.hash;
  } catch {
    return false;
  }
}
