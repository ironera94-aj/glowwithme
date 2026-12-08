import crypto from 'node:crypto';

const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000; // Persistent until manual logout

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function generateId(prefix = 'id') {
  return `${prefix}_${crypto.randomUUID()}`;
}

export function createSession(db, userId, role) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, role, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(tokenHash, userId, role, expiresAt, now.toISOString());

  return { token: rawToken, expiresAt };
}

export function authenticateToken(db, rawToken) {
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 32) {
    return null;
  }
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT s.user_id, s.role, s.expires_at, u.display_name, u.account_status
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);

  if (!row) return null;
  if (row.account_status !== 'active') return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return {
    userId: row.user_id,
    role: row.role,
    displayName: row.display_name,
    expiresAt: row.expires_at,
  };
}

export function extractBearerToken(req) {
  const header = req.headers?.authorization || '';
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

export function verifyAdminAccessCode(providedCode, expectedCode) {
  if (!expectedCode || typeof providedCode !== 'string') return false;
  const a = Buffer.from(providedCode);
  const b = Buffer.from(expectedCode);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password, salt, expectedHashHex) {
  if (typeof password !== 'string' || !salt || !expectedHashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function revokeSession(db, rawToken) {
  if (!rawToken) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
}
