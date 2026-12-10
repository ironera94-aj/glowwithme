import http from 'node:http';
import { initDatabase } from './db.js';
import {
  generateId,
  createSession,
  authenticateToken,
  extractBearerToken,
  verifyAdminAccessCode,
  hashPassword,
  verifyPassword,
  revokeSession,
} from './auth.js';
import { RateLimiter } from './rateLimiter.js';
import { ChatWebSocketHub } from './ws.js';
import { generateBloomAIReply, getGeminiConfig } from './geminiService.js';

const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGE_LEN = 2000;

const VALID_SUPPORT_CATEGORIES = new Set([
  'General PCOS Support',
  'Menstrual Cycle & Period Tracking',
  'Symptoms & Wellness Tracking',
  'Nutrition & Meal Planning',
  'Yoga & Physical Activity',
  'Water Intake & Hydration',
  'Sleep & Stress Management',
  'App Technical Issues',
  'Account & Login Support',
  'Billing & Subscription',
  'Other Questions',
]);

const VALID_WORKFLOW_STAGES = new Set([
  'New Request',
  'Greeting Sent',
  'Understanding User Concern',
  'Information Requested',
  'Under Investigation',
  'Waiting for User',
  'Escalated to Specialist',
  'Resolved',
  'Closed',
]);

function cleanStr(val, max = 200) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

function sendJson(res, status, data, originHeader) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
  if (originHeader) {
    headers['Access-Control-Allow-Origin'] = originHeader;
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PATCH, DELETE, OPTIONS';
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body too large.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload.'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

export function createChatServer({
  dbPath,
  geminiFn = generateBloomAIReply,
  adminAccessCode = process.env.ADMIN_ACCESS_CODE || '',
  allowedOrigins = (
    process.env.ALLOWED_ORIGIN ||
    'https://ironera94-aj.github.io,http://localhost:5173,http://localhost:5174,https://localhost,http://localhost,capacitor://localhost'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
} = {}) {
  const db = initDatabase(dbPath);
  const wsHub = new ChatWebSocketHub(db, authenticateToken);
  const chatLimiter = new RateLimiter({ windowMs: 60_000, maxRequests: 30 });
  const aiLimiter = new RateLimiter({ windowMs: 60_000, maxRequests: 12 });

  const getOrigin = (req) => {
    const origin = req.headers?.origin;
    if (!origin) return null;
    if (allowedOrigins.includes(origin)) return origin;
    return null;
  };

  const getAdminAvailability = () => {
    const onlineRow = db
      .prepare("SELECT COUNT(*) as c FROM admin_presence WHERE status = 'online'")
      .get();
    if (onlineRow?.c > 0) return 'online';
    const unavailRow = db
      .prepare("SELECT COUNT(*) as c FROM admin_presence WHERE status = 'unavailable'")
      .get();
    if (unavailRow?.c > 0) return 'unavailable';
    return 'offline';
  };

  const server = http.createServer(async (req, res) => {
    const corsOrigin = getOrigin(req);
    if (req.headers?.origin && !corsOrigin) {
      sendJson(res, 403, { error: 'Origin not allowed.' }, null);
      return;
    }

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {}, corsOrigin);
      return;
    }

    const url = new URL(req.url || '/', 'http://localhost');
    const pathName = url.pathname;

    try {
      if (req.method === 'GET' && pathName === '/api/health') {
        sendJson(res, 200, { ok: true }, corsOrigin);
        return;
      }

      if (req.method === 'GET' && pathName === '/api/support/status') {
        const gemini = getGeminiConfig();
        sendJson(
          res,
          200,
          {
            adminAvailability: getAdminAvailability(),
            ai: { available: gemini.configured, model: gemini.model },
          },
          corsOrigin
        );
        return;
      }

      // Register unique user account in database
      if (req.method === 'POST' && pathName === '/api/auth/register') {
        const body = await readJsonBody(req);
        const username = cleanStr(body.username, 40);
        const password = typeof body.password === 'string' ? body.password : '';
        if (username.length < 2) {
          sendJson(res, 400, { error: 'Username must be at least 2 characters.' }, corsOrigin);
          return;
        }
        if (password.length < 6 || password.length > 64) {
          sendJson(res, 400, { error: 'Password must be 6 to 64 characters.' }, corsOrigin);
          return;
        }

        const existing = db
          .prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)')
          .get(username);
        if (existing) {
          sendJson(
            res,
            409,
            { error: 'Username is already taken. Please sign in or choose another username.' },
            corsOrigin
          );
          return;
        }

        const userId = generateId('usr');
        const { salt, hash } = hashPassword(password);
        const age = cleanStr(String(body.age || ''), 10);
        const heightCm = cleanStr(String(body.heightCm || ''), 10);
        const weightKg = cleanStr(String(body.weightKg || ''), 10);
        const now = new Date().toISOString();

        db.prepare(
          `INSERT INTO users (id, username, display_name, role, account_status, password_salt, password_hash, age, height_cm, weight_kg, created_at)
           VALUES (?, ?, ?, 'user', 'active', ?, ?, ?, ?, ?, ?)`
        ).run(userId, username, username, salt, hash, age, heightCm, weightKg, now);

        const session = createSession(db, userId, 'user');
        sendJson(
          res,
          201,
          {
            token: session.token,
            expiresAt: session.expiresAt,
            user: {
              id: userId,
              username,
              displayName: username,
              role: 'user',
              age,
              heightCm,
              weightKg,
            },
          },
          corsOrigin
        );
        return;
      }

      // Login with unique username & password against database
      if (req.method === 'POST' && pathName === '/api/auth/login') {
        const body = await readJsonBody(req);
        const username = cleanStr(body.username, 40);
        const password = typeof body.password === 'string' ? body.password : '';
        if (!username || !password) {
          sendJson(res, 400, { error: 'Username and password are required.' }, corsOrigin);
          return;
        }

        const row = db
          .prepare(
            `SELECT id, username, display_name, password_salt, password_hash, age, height_cm, weight_kg, account_status
             FROM users
             WHERE LOWER(username) = LOWER(?) AND role = 'user'`
          )
          .get(username);

        if (!row || !row.password_salt || !row.password_hash) {
          sendJson(
            res,
            401,
            { error: 'Account not found. Please register first or check your username.' },
            corsOrigin
          );
          return;
        }
        if (row.account_status !== 'active') {
          sendJson(res, 403, { error: 'Account is not active.' }, corsOrigin);
          return;
        }
        if (!verifyPassword(password, row.password_salt, row.password_hash)) {
          sendJson(res, 401, { error: 'Incorrect password.' }, corsOrigin);
          return;
        }

        const session = createSession(db, row.id, 'user');
        sendJson(
          res,
          200,
          {
            token: session.token,
            expiresAt: session.expiresAt,
            user: {
              id: row.id,
              username: row.username,
              displayName: row.display_name,
              role: 'user',
              age: row.age || '',
              heightCm: row.height_cm || '',
              weightKg: row.weight_kg || '',
            },
          },
          corsOrigin
        );
        return;
      }

      // Reset registered user password in database
      if (req.method === 'POST' && pathName === '/api/auth/reset-password') {
        const body = await readJsonBody(req);
        const username = cleanStr(body.username, 40);
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        if (!username || newPassword.length < 6 || newPassword.length > 64) {
          sendJson(
            res,
            400,
            { error: 'Valid username and new password (6–64 chars) are required.' },
            corsOrigin
          );
          return;
        }
        const row = db
          .prepare("SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND role = 'user'")
          .get(username);
        if (!row) {
          sendJson(res, 404, { error: 'User account not found.' }, corsOrigin);
          return;
        }
        const { salt, hash } = hashPassword(newPassword);
        db.prepare('UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?').run(
          salt,
          hash,
          row.id
        );
        sendJson(res, 200, { ok: true }, corsOrigin);
        return;
      }

      // Create or resume regular user session
      if (req.method === 'POST' && pathName === '/api/auth/session') {
        const body = await readJsonBody(req);
        const displayName = cleanStr(body.displayName, 40) || 'Wellness Guest';
        const existingId = cleanStr(body.userId, 60);
        let userId = existingId;
        const existing = existingId
          ? db.prepare("SELECT id, role FROM users WHERE id = ? AND role = 'user'").get(existingId)
          : null;

        if (!existing) {
          userId = generateId('usr');
          db.prepare(
            "INSERT INTO users (id, display_name, role, account_status, created_at) VALUES (?, ?, 'user', 'active', ?)"
          ).run(userId, displayName, new Date().toISOString());
        } else {
          db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(displayName, userId);
        }

        const session = createSession(db, userId, 'user');
        sendJson(
          res,
          200,
          { token: session.token, expiresAt: session.expiresAt, user: { id: userId, displayName, role: 'user' } },
          corsOrigin
        );
        return;
      }

      // Admin login (checks DB reset password first, then server-configured ADMIN_ACCESS_CODE)
      if (req.method === 'POST' && pathName === '/api/auth/admin') {
        const adminId = 'admin_primary';
        const storedCred = db
          .prepare('SELECT salt, password_hash FROM admin_credentials WHERE admin_id = ?')
          .get(adminId);

        if (!storedCred && !adminAccessCode) {
          sendJson(
            res,
            503,
            { error: 'ADMIN_ACCESS_CODE is not configured on the server.' },
            corsOrigin
          );
          return;
        }
        const body = await readJsonBody(req);
        const validAdmin = storedCred
          ? verifyPassword(body.adminCode, storedCred.salt, storedCred.password_hash)
          : verifyAdminAccessCode(body.adminCode, adminAccessCode);

        if (!validAdmin) {
          sendJson(res, 401, { error: 'Invalid administrator credentials.' }, corsOrigin);
          return;
        }
        const displayName = cleanStr(body.displayName, 40) || 'Support Administrator';
        const existingAdmin = db.prepare('SELECT id FROM users WHERE id = ?').get(adminId);
        if (!existingAdmin) {
          db.prepare(
            "INSERT INTO users (id, display_name, role, account_status, created_at) VALUES (?, ?, 'admin', 'active', ?)"
          ).run(adminId, displayName, new Date().toISOString());
        }
        const nowIso = new Date().toISOString();
        db.prepare(
          `INSERT INTO admin_presence (admin_id, status, updated_at) VALUES (?, 'online', ?)
           ON CONFLICT(admin_id) DO UPDATE SET status = 'online', updated_at = excluded.updated_at`
        ).run(adminId, nowIso);

        const session = createSession(db, adminId, 'admin');
        wsHub.broadcastAll({ type: 'presence', adminAvailability: getAdminAvailability() });
        sendJson(
          res,
          200,
          { token: session.token, expiresAt: session.expiresAt, user: { id: adminId, displayName, role: 'admin' } },
          corsOrigin
        );
        return;
      }

      // Admin password reset (requires verifying current access code or current password)
      if (req.method === 'POST' && pathName === '/api/auth/admin/reset-password') {
        const adminId = 'admin_primary';
        const storedCred = db
          .prepare('SELECT salt, password_hash FROM admin_credentials WHERE admin_id = ?')
          .get(adminId);

        if (!storedCred && !adminAccessCode) {
          sendJson(res, 503, { error: 'ADMIN_ACCESS_CODE is not configured on the server.' }, corsOrigin);
          return;
        }
        const body = await readJsonBody(req);
        const validCurrent = storedCred
          ? verifyPassword(body.currentCode, storedCred.salt, storedCred.password_hash)
          : verifyAdminAccessCode(body.currentCode, adminAccessCode);

        if (!validCurrent) {
          sendJson(res, 401, { error: 'Current administrator password/code is incorrect.' }, corsOrigin);
          return;
        }
        const newCode = typeof body.newCode === 'string' ? body.newCode.trim() : '';
        if (newCode.length < 6 || newCode.length > 64) {
          sendJson(res, 400, { error: 'New password must be 6 to 64 characters.' }, corsOrigin);
          return;
        }
        const { salt, hash } = hashPassword(newCode);
        const nowIso = new Date().toISOString();
        db.prepare(
          `INSERT INTO admin_credentials (admin_id, salt, password_hash, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(admin_id) DO UPDATE SET salt = excluded.salt, password_hash = excluded.password_hash, updated_at = excluded.updated_at`
        ).run(adminId, salt, hash, nowIso);
        sendJson(res, 200, { ok: true }, corsOrigin);
        return;
      }

      // Protected routes require valid bearer token
      const rawToken = extractBearerToken(req);
      const auth = authenticateToken(db, rawToken);
      if (!auth) {
        sendJson(res, 401, { error: 'Authentication required.' }, corsOrigin);
        return;
      }

      if (req.method === 'POST' && pathName === '/api/auth/logout') {
        revokeSession(db, rawToken);
        if (auth.role === 'admin') {
          db.prepare(
            `INSERT INTO admin_presence (admin_id, status, updated_at) VALUES (?, 'offline', ?)
             ON CONFLICT(admin_id) DO UPDATE SET status = 'offline', updated_at = excluded.updated_at`
          ).run(auth.userId, new Date().toISOString());
          wsHub.broadcastAll({ type: 'presence', adminAvailability: getAdminAvailability() });
        }
        sendJson(res, 200, { ok: true }, corsOrigin);
        return;
      }

      // ---- HUMAN SUPPORT (USER) ----------------------------------------------------------------
      if (req.method === 'GET' && pathName === '/api/support/conversations') {
        const rows = db
          .prepare(
            `SELECT id, user_id, assigned_admin_id, status, created_at, updated_at, closed_at
             FROM support_conversations
             WHERE user_id = ?
             ORDER BY updated_at DESC`
          )
          .all(auth.userId);
        sendJson(res, 200, { conversations: rows }, corsOrigin);
        return;
      }

      if (req.method === 'POST' && pathName === '/api/support/conversations') {
        const body = await readJsonBody(req);
        const initialMessage = cleanStr(body.message, MAX_MESSAGE_LEN);
        const now = new Date().toISOString();
        const convId = generateId('sup');

        db.prepare(
          `INSERT INTO support_conversations (id, user_id, assigned_admin_id, status, created_at, updated_at)
           VALUES (?, ?, NULL, 'waiting', ?, ?)`
        ).run(convId, auth.userId, now, now);

        let firstMsg = null;
        if (initialMessage) {
          const msgId = generateId('msg');
          db.prepare(
            `INSERT INTO support_messages (id, conversation_id, sender_id, sender_role, message_content, message_status, client_msg_id, created_at)
             VALUES (?, ?, ?, 'user', ?, 'sent', ?, ?)`
          ).run(msgId, convId, auth.userId, initialMessage, cleanStr(body.clientMsgId, 60) || null, now);
          firstMsg = db.prepare('SELECT * FROM support_messages WHERE id = ?').get(msgId);
        }

        const conversation = db.prepare('SELECT * FROM support_conversations WHERE id = ?').get(convId);
        wsHub.broadcastAdmins({ type: 'conversation:new', conversation, message: firstMsg });
        sendJson(res, 201, { conversation, message: firstMsg }, corsOrigin);
        return;
      }

      const supMsgMatch = /^\/api\/support\/conversations\/([^/]+)\/messages$/.exec(pathName);
      if (supMsgMatch) {
        const convId = decodeURIComponent(supMsgMatch[1]);
        const conv = db.prepare('SELECT * FROM support_conversations WHERE id = ?').get(convId);
        if (!conv) {
          sendJson(res, 404, { error: 'Conversation not found.' }, corsOrigin);
          return;
        }
        if (auth.role !== 'admin' && conv.user_id !== auth.userId) {
          sendJson(res, 403, { error: 'Forbidden.' }, corsOrigin);
          return;
        }

        if (req.method === 'GET') {
          const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 40));
          const before = cleanStr(url.searchParams.get('before'), 40);
          const rows = before
            ? db
                .prepare(
                  `SELECT id, conversation_id, sender_id, sender_role, message_content, message_status, created_at
                   FROM support_messages
                   WHERE conversation_id = ? AND created_at < ?
                   ORDER BY created_at DESC LIMIT ?`
                )
                .all(convId, before, limit)
                .reverse()
            : db
                .prepare(
                  `SELECT id, conversation_id, sender_id, sender_role, message_content, message_status, created_at
                   FROM support_messages
                   WHERE conversation_id = ?
                   ORDER BY created_at DESC LIMIT ?`
                )
                .all(convId, limit)
                .reverse();

          sendJson(res, 200, { messages: rows }, corsOrigin);
          return;
        }

        if (req.method === 'POST') {
          const rate = chatLimiter.check(auth.userId);
          if (!rate.allowed) {
            sendJson(res, 429, { error: 'Rate limit exceeded. Please wait briefly.' }, corsOrigin);
            return;
          }
          const body = await readJsonBody(req);
          const content = cleanStr(body.content, MAX_MESSAGE_LEN);
          if (!content) {
            sendJson(res, 400, { error: 'Message content is required.' }, corsOrigin);
            return;
          }
          if (conv.status === 'closed' && auth.role !== 'admin') {
            sendJson(res, 400, { error: 'Conversation is closed. Reopen it to send a message.' }, corsOrigin);
            return;
          }

          const clientMsgId = cleanStr(body.clientMsgId, 60) || null;
          if (clientMsgId) {
            const existingMsg = db
              .prepare('SELECT * FROM support_messages WHERE conversation_id = ? AND client_msg_id = ?')
              .get(convId, clientMsgId);
            if (existingMsg) {
              sendJson(res, 200, { message: existingMsg, deduplicated: true }, corsOrigin);
              return;
            }
          }

          const now = new Date().toISOString();
          const msgId = generateId('msg');
          const status = auth.role === 'admin' ? 'delivered' : 'sent';
          db.prepare(
            `INSERT INTO support_messages (id, conversation_id, sender_id, sender_role, message_content, message_status, client_msg_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(msgId, convId, auth.userId, auth.role, content, status, clientMsgId, now);

          const nextConvStatus = auth.role === 'admin' ? 'active' : conv.status;
          db.prepare('UPDATE support_conversations SET status = ?, updated_at = ? WHERE id = ?').run(
            nextConvStatus,
            now,
            convId
          );

          const message = db.prepare('SELECT * FROM support_messages WHERE id = ?').get(msgId);
          wsHub.broadcastToConversation(convId, { type: 'message:new', conversationId: convId, message });
          sendJson(res, 201, { message }, corsOrigin);
          return;
        }
      }

      const supConvMatch = /^\/api\/support\/conversations\/([^/]+)$/.exec(pathName);
      if (supConvMatch && req.method === 'DELETE') {
        const convId = decodeURIComponent(supConvMatch[1]);
        const conv = db.prepare('SELECT * FROM support_conversations WHERE id = ?').get(convId);
        if (!conv) {
          sendJson(res, 404, { error: 'Conversation not found.' }, corsOrigin);
          return;
        }
        if (auth.role !== 'admin' && conv.user_id !== auth.userId) {
          sendJson(res, 403, { error: 'Forbidden.' }, corsOrigin);
          return;
        }
        wsHub.broadcastToConversation(convId, { type: 'conversation:deleted', conversationId: convId });
        db.prepare('DELETE FROM support_conversations WHERE id = ?').run(convId);
        sendJson(res, 200, { ok: true, conversationId: convId }, corsOrigin);
        return;
      }

      if (supConvMatch && req.method === 'PATCH') {
        const convId = decodeURIComponent(supConvMatch[1]);
        const conv = db.prepare('SELECT * FROM support_conversations WHERE id = ?').get(convId);
        if (!conv) {
          sendJson(res, 404, { error: 'Conversation not found.' }, corsOrigin);
          return;
        }
        if (auth.role !== 'admin' && conv.user_id !== auth.userId) {
          sendJson(res, 403, { error: 'Forbidden.' }, corsOrigin);
          return;
        }
        const body = await readJsonBody(req);
        const now = new Date().toISOString();
        let nextStatus = conv.status;
        let nextAdmin = conv.assigned_admin_id;
        let closedAt = conv.closed_at;

        if (body.status && ['waiting', 'active', 'closed'].includes(body.status)) {
          if (auth.role !== 'admin' && body.status === 'active') {
            sendJson(res, 403, { error: 'Only administrators can set active status.' }, corsOrigin);
            return;
          }
          nextStatus = body.status;
          closedAt = nextStatus === 'closed' ? now : null;
        }

        if (body.assignToSelf && auth.role === 'admin') {
          nextAdmin = auth.userId;
          if (nextStatus === 'waiting') nextStatus = 'active';
        }

        db.prepare(
          'UPDATE support_conversations SET status = ?, assigned_admin_id = ?, updated_at = ?, closed_at = ? WHERE id = ?'
        ).run(nextStatus, nextAdmin, now, closedAt, convId);

        const updated = db.prepare('SELECT * FROM support_conversations WHERE id = ?').get(convId);
        wsHub.broadcastToConversation(convId, { type: 'conversation:updated', conversation: updated });
        sendJson(res, 200, { conversation: updated }, corsOrigin);
        return;
      }

      // ---- ADMIN DASHBOARD (ADMIN ROLE ONLY) ---------------------------------------------------
      if (pathName.startsWith('/api/admin/')) {
        if (auth.role !== 'admin') {
          sendJson(res, 403, { error: 'Administrator role required.' }, corsOrigin);
          return;
        }

        if (req.method === 'GET' && pathName === '/api/admin/conversations') {
          const statusFilter = url.searchParams.get('status') || 'all';
          const q = cleanStr(url.searchParams.get('q'), 80).toLowerCase();

          let rows = db
            .prepare(
              `SELECT c.*, u.display_name as user_name
               FROM support_conversations c
               JOIN users u ON u.id = c.user_id
               ORDER BY c.updated_at DESC`
            )
            .all();

          if (['waiting', 'active', 'closed'].includes(statusFilter)) {
            rows = rows.filter((r) => r.status === statusFilter);
          }
          if (q) {
            rows = rows.filter(
              (r) => r.user_name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)
            );
          }
          const loggedInRow = db
            .prepare(
              `SELECT COUNT(DISTINCT user_id) as count
               FROM sessions
               WHERE role = 'user' AND expires_at > ?`
            )
            .get(new Date().toISOString());
          const loggedInUsersCount = Number(loggedInRow?.count || 0);

          sendJson(res, 200, { conversations: rows, loggedInUsersCount }, corsOrigin);
          return;
        }

        if (req.method === 'POST' && pathName === '/api/admin/presence') {
          const body = await readJsonBody(req);
          const status = ['online', 'offline', 'unavailable'].includes(body.status)
            ? body.status
            : 'offline';
          db.prepare(
            `INSERT INTO admin_presence (admin_id, status, updated_at) VALUES (?, ?, ?)
             ON CONFLICT(admin_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`
          ).run(auth.userId, status, new Date().toISOString());
          const availability = getAdminAvailability();
          wsHub.broadcastAll({ type: 'presence', adminAvailability: availability });
          sendJson(res, 200, { adminAvailability: availability }, corsOrigin);
          return;
        }

        const notesMatch = /^\/api\/admin\/conversations\/([^/]+)\/notes$/.exec(pathName);
        if (notesMatch) {
          const convId = decodeURIComponent(notesMatch[1]);
          if (req.method === 'GET') {
            const notes = db
              .prepare('SELECT * FROM admin_notes WHERE conversation_id = ? ORDER BY created_at DESC')
              .all(convId);
            sendJson(res, 200, { notes }, corsOrigin);
            return;
          }
          if (req.method === 'POST') {
            const body = await readJsonBody(req);
            const noteContent = cleanStr(body.note, 1000);
            if (!noteContent) {
              sendJson(res, 400, { error: 'Note content required.' }, corsOrigin);
              return;
            }
            const noteId = generateId('note');
            const now = new Date().toISOString();
            db.prepare(
              'INSERT INTO admin_notes (id, conversation_id, admin_id, note_content, created_at) VALUES (?, ?, ?, ?, ?)'
            ).run(noteId, convId, auth.userId, noteContent, now);
            const note = db.prepare('SELECT * FROM admin_notes WHERE id = ?').get(noteId);
            sendJson(res, 201, { note }, corsOrigin);
            return;
          }
        }

        const workflowMatch = /^\/api\/admin\/conversations\/([^/]+)\/workflow$/.exec(pathName);
        if (workflowMatch) {
          const convId = decodeURIComponent(workflowMatch[1]);
          const conv = db.prepare('SELECT * FROM support_conversations WHERE id = ?').get(convId);
          if (!conv) {
            sendJson(res, 404, { error: 'Conversation not found.' }, corsOrigin);
            return;
          }
          if (req.method === 'GET') {
            const stageHistory = db
              .prepare('SELECT * FROM support_stage_history WHERE conversation_id = ? ORDER BY created_at DESC')
              .all(convId);
            sendJson(
              res,
              200,
              {
                category: conv.category || 'General PCOS Support',
                workflow_stage: conv.workflow_stage || 'New Request',
                stageHistory,
              },
              corsOrigin
            );
            return;
          }
          if (req.method === 'PATCH') {
            const body = await readJsonBody(req);
            const nextCategory = body.category !== undefined ? cleanStr(body.category, 80) : conv.category;
            const nextStage = body.stage !== undefined ? cleanStr(body.stage, 60) : conv.workflow_stage;

            if (body.category !== undefined && !VALID_SUPPORT_CATEGORIES.has(nextCategory)) {
              sendJson(res, 400, { error: 'Invalid support category.' }, corsOrigin);
              return;
            }
            if (body.stage !== undefined && !VALID_WORKFLOW_STAGES.has(nextStage)) {
              sendJson(res, 400, { error: 'Invalid workflow stage.' }, corsOrigin);
              return;
            }

            const now = new Date().toISOString();
            let nextStatus = conv.status;
            let closedAt = conv.closed_at;
            if (nextStage === 'Closed') {
              nextStatus = 'closed';
              closedAt = now;
            } else if (nextStage === 'Resolved' && conv.status === 'waiting') {
              nextStatus = 'active';
            }

            db.prepare(
              `UPDATE support_conversations
               SET category = ?, workflow_stage = ?, status = ?, closed_at = ?, updated_at = ?
               WHERE id = ?`
            ).run(
              nextCategory || 'General PCOS Support',
              nextStage || 'New Request',
              nextStatus,
              closedAt,
              now,
              convId
            );

            if (body.stage !== undefined && nextStage !== conv.workflow_stage) {
              const adminUser = db.prepare('SELECT display_name FROM users WHERE id = ?').get(auth.userId);
              db.prepare(
                `INSERT INTO support_stage_history (id, conversation_id, stage, changed_by_admin_id, changed_by_name, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)`
              ).run(generateId('stg'), convId, nextStage, auth.userId, adminUser?.display_name || 'admin', now);
            }

            const updated = db
              .prepare(
                `SELECT c.*, u.display_name as user_name
                 FROM support_conversations c
                 JOIN users u ON u.id = c.user_id
                 WHERE c.id = ?`
              )
              .get(convId);
            const stageHistory = db
              .prepare('SELECT * FROM support_stage_history WHERE conversation_id = ? ORDER BY created_at DESC')
              .all(convId);
            wsHub.broadcastAdmins({ type: 'conversation:updated', conversation: updated });
            sendJson(res, 200, { conversation: updated, stageHistory }, corsOrigin);
            return;
          }
        }
      }

      // ---- BLOOM AI (GOOGLE GEMINI BACKEND PROXY) ----------------------------------------------
      if (req.method === 'GET' && pathName === '/api/ai/conversations') {
        const rows = db
          .prepare('SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY updated_at DESC')
          .all(auth.userId);
        sendJson(res, 200, { conversations: rows }, corsOrigin);
        return;
      }

      if (req.method === 'POST' && pathName === '/api/ai/conversations') {
        const body = await readJsonBody(req);
        const title = cleanStr(body.title, 80) || 'Bloom AI Chat';
        const id = generateId('ai');
        const now = new Date().toISOString();
        db.prepare(
          'INSERT INTO ai_conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
        ).run(id, auth.userId, title, now, now);
        const conversation = db.prepare('SELECT * FROM ai_conversations WHERE id = ?').get(id);
        sendJson(res, 201, { conversation }, corsOrigin);
        return;
      }

      const aiConvMatch = /^\/api\/ai\/conversations\/([^/]+)$/.exec(pathName);
      if (aiConvMatch && req.method === 'DELETE') {
        const convId = decodeURIComponent(aiConvMatch[1]);
        const conv = db.prepare('SELECT * FROM ai_conversations WHERE id = ?').get(convId);
        if (!conv) {
          sendJson(res, 404, { error: 'AI conversation not found.' }, corsOrigin);
          return;
        }
        if (conv.user_id !== auth.userId) {
          sendJson(res, 403, { error: 'Forbidden.' }, corsOrigin);
          return;
        }
        db.prepare('DELETE FROM ai_conversations WHERE id = ?').run(convId);
        sendJson(res, 200, { ok: true }, corsOrigin);
        return;
      }

      const aiMsgMatch = /^\/api\/ai\/conversations\/([^/]+)\/messages$/.exec(pathName);
      if (aiMsgMatch) {
        const convId = decodeURIComponent(aiMsgMatch[1]);
        const conv = db.prepare('SELECT * FROM ai_conversations WHERE id = ?').get(convId);
        if (!conv) {
          sendJson(res, 404, { error: 'AI conversation not found.' }, corsOrigin);
          return;
        }
        if (conv.user_id !== auth.userId) {
          sendJson(res, 403, { error: 'Forbidden.' }, corsOrigin);
          return;
        }

        if (req.method === 'GET') {
          const messages = db
            .prepare('SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC')
            .all(convId);
          sendJson(res, 200, { messages }, corsOrigin);
          return;
        }

        if (req.method === 'DELETE') {
          db.prepare('DELETE FROM ai_messages WHERE conversation_id = ?').run(convId);
          sendJson(res, 200, { ok: true }, corsOrigin);
          return;
        }

        if (req.method === 'POST') {
          const rate = aiLimiter.check(auth.userId);
          if (!rate.allowed) {
            sendJson(res, 429, { error: 'AI rate limit exceeded. Please wait a moment.' }, corsOrigin);
            return;
          }
          const body = await readJsonBody(req);
          const content = cleanStr(body.content, MAX_MESSAGE_LEN);
          if (!content) {
            sendJson(res, 400, { error: 'Message content is required.' }, corsOrigin);
            return;
          }

          const history = db
            .prepare('SELECT sender_role, message_content FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC')
            .all(convId);

          const userMsgId = generateId('aimsg');
          const now = new Date().toISOString();
          db.prepare(
            `INSERT INTO ai_messages (id, conversation_id, sender_role, message_content, response_status, created_at)
             VALUES (?, ?, 'user', ?, 'completed', ?)`
          ).run(userMsgId, convId, content, now);

          const consentedContext =
            body.consentGranted === true && body.context && typeof body.context === 'object'
              ? body.context
              : null;

          try {
            const reply = await geminiFn({
              userMessage: content,
              history,
              consentedContext,
            });
            const aiMsgId = generateId('aimsg');
            const aiNow = new Date().toISOString();
            db.prepare(
              `INSERT INTO ai_messages (id, conversation_id, sender_role, message_content, response_status, created_at)
               VALUES (?, ?, 'assistant', ?, 'completed', ?)`
            ).run(aiMsgId, convId, reply.text, aiNow);
            db.prepare('UPDATE ai_conversations SET updated_at = ? WHERE id = ?').run(aiNow, convId);

            const userMessage = db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(userMsgId);
            const assistantMessage = db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(aiMsgId);
            sendJson(
              res,
              201,
              { userMessage, assistantMessage, model: reply.model },
              corsOrigin
            );
          } catch (aiErr) {
            const status = aiErr.statusCode || 502;
            const userMessage = db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(userMsgId);
            sendJson(
              res,
              status,
              {
                error: aiErr.message || 'Bloom AI is currently unavailable.',
                code: aiErr.code || 'AI_ERROR',
                userMessage,
              },
              corsOrigin
            );
          }
          return;
        }
      }

      const aiFeedbackMatch = /^\/api\/ai\/messages\/([^/]+)\/feedback$/.exec(pathName);
      if (aiFeedbackMatch && req.method === 'POST') {
        const msgId = decodeURIComponent(aiFeedbackMatch[1]);
        const msg = db
          .prepare(
            `SELECT m.id, c.user_id FROM ai_messages m
             JOIN ai_conversations c ON c.id = m.conversation_id
             WHERE m.id = ?`
          )
          .get(msgId);
        if (!msg) {
          sendJson(res, 404, { error: 'Message not found.' }, corsOrigin);
          return;
        }
        if (msg.user_id !== auth.userId) {
          sendJson(res, 403, { error: 'Forbidden.' }, corsOrigin);
          return;
        }
        const body = await readJsonBody(req);
        const fb = ['helpful', 'not_helpful'].includes(body.feedback) ? body.feedback : null;
        db.prepare('UPDATE ai_messages SET feedback = ? WHERE id = ?').run(fb, msgId);
        sendJson(res, 200, { ok: true, feedback: fb }, corsOrigin);
        return;
      }

      // ---- PRIVACY EXPORT & ACCOUNT DELETION ---------------------------------------------------
      if (req.method === 'GET' && pathName === '/api/privacy/export') {
        const supportConversations = db
          .prepare('SELECT * FROM support_conversations WHERE user_id = ?')
          .all(auth.userId);
        const supportMessages = db
          .prepare(
            `SELECT m.* FROM support_messages m
             JOIN support_conversations c ON c.id = m.conversation_id
             WHERE c.user_id = ?`
          )
          .all(auth.userId);
        const aiConversations = db
          .prepare('SELECT * FROM ai_conversations WHERE user_id = ?')
          .all(auth.userId);
        const aiMessages = db
          .prepare(
            `SELECT m.* FROM ai_messages m
             JOIN ai_conversations c ON c.id = m.conversation_id
             WHERE c.user_id = ?`
          )
          .all(auth.userId);
        sendJson(
          res,
          200,
          { supportConversations, supportMessages, aiConversations, aiMessages },
          corsOrigin
        );
        return;
      }

      if (req.method === 'DELETE' && pathName === '/api/privacy/account') {
        db.prepare('DELETE FROM users WHERE id = ?').run(auth.userId);
        sendJson(res, 200, { ok: true }, corsOrigin);
        return;
      }

      sendJson(res, 404, { error: 'Not found.' }, corsOrigin);
    } catch (err) {
      const status = err.statusCode || 500;
      sendJson(res, status, { error: err.message || 'Internal server error.' }, corsOrigin);
    }
  });

  server.on('upgrade', (req, socket) => {
    wsHub.handleUpgrade(req, socket);
  });

  return { server, db, wsHub };
}
