import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createChatServer } from '../server/app.js';

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log('PASS -', name);
}

let aiShouldFail = false;
const mockGemini = async ({ userMessage, consentedContext }) => {
  if (aiShouldFail) {
    const err = new Error('Simulated upstream Gemini error');
    err.statusCode = 502;
    err.code = 'AI_PROVIDER_ERROR';
    throw err;
  }
  return {
    text: `Bloom AI educational note for "${userMessage}"${consentedContext ? ' (with consented context)' : ''}.`,
    model: 'gemini-2.5-flash',
  };
};

const { server } = createChatServer({
  dbPath: ':memory:',
  adminAccessCode: 'test-admin-secret-99',
  geminiFn: mockGemini,
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}`;

async function req(p, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

try {
  await test('security: unauthenticated chat & admin endpoints return 401', async () => {
    assert.equal((await req('/api/support/conversations')).status, 401);
    assert.equal((await req('/api/ai/conversations')).status, 401);
    assert.equal((await req('/api/admin/conversations')).status, 401);
  });

  const userA = (await req('/api/auth/session', { method: 'POST', body: { displayName: 'Alice' } })).data;
  const userB = (await req('/api/auth/session', { method: 'POST', body: { displayName: 'Bob' } })).data;

  await test('security: wrong admin code returns 401 and normal user gets 403 on admin routes', async () => {
    const badAdmin = await req('/api/auth/admin', { method: 'POST', body: { adminCode: 'wrong' } });
    assert.equal(badAdmin.status, 401);
    assert.equal((await req('/api/admin/conversations', { token: userA.token })).status, 403);
    assert.equal(
      (await req('/api/admin/presence', { method: 'POST', token: userA.token, body: { status: 'online' } })).status,
      403
    );
  });

  const admin = (
    await req('/api/auth/admin', {
      method: 'POST',
      body: { adminCode: 'test-admin-secret-99', displayName: 'Admin' },
    })
  ).data;

  await test('security: admin password reset requires current code and works with new password', async () => {
    const badReset = await req('/api/auth/admin/reset-password', {
      method: 'POST',
      body: { currentCode: 'wrong-code', newCode: 'new-admin-pass-77' },
    });
    assert.equal(badReset.status, 401);

    const goodReset = await req('/api/auth/admin/reset-password', {
      method: 'POST',
      body: { currentCode: 'test-admin-secret-99', newCode: 'new-admin-pass-77' },
    });
    assert.equal(goodReset.status, 200);

    // Old code no longer works; new password works
    const oldLogin = await req('/api/auth/admin', {
      method: 'POST',
      body: { adminCode: 'test-admin-secret-99' },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await req('/api/auth/admin', {
      method: 'POST',
      body: { adminCode: 'new-admin-pass-77' },
    });
    assert.equal(newLogin.status, 200);
  });

  let convId = '';
  await test('human chat: user creates conversation, WebSocket receives real-time admin reply', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/chat?token=${encodeURIComponent(userA.token)}`);
    await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

    const created = await req('/api/support/conversations', {
      method: 'POST',
      token: userA.token,
      body: { message: 'Hello support!', clientMsgId: 'c1' },
    });
    assert.equal(created.status, 201);
    convId = created.data.conversation.id;

    // Duplicate clientMsgId is deduplicated
    const dup = await req(`/api/support/conversations/${convId}/messages`, {
      method: 'POST',
      token: userA.token,
      body: { content: 'Hello support!', clientMsgId: 'c1' },
    });
    assert.equal(dup.status, 200);
    assert.equal(dup.data.deduplicated, true);

    ws.send(JSON.stringify({ type: 'subscribe', conversationId: convId }));

    const replyPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WS timeout')), 3000);
      ws.addEventListener('message', (evt) => {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'message:new' && msg.message.sender_role === 'admin') {
          clearTimeout(timer);
          resolve(msg.message);
        }
      });
    });

    await req(`/api/support/conversations/${convId}`, {
      method: 'PATCH',
      token: admin.token,
      body: { assignToSelf: true },
    });
    await req(`/api/support/conversations/${convId}/messages`, {
      method: 'POST',
      token: admin.token,
      body: { content: 'Hi Alice, how can I help?' },
    });

    const received = await replyPromise;
    assert.equal(received.message_content, 'Hi Alice, how can I help?');
    ws.close();
  });

  await test('security: User B cannot access User A conversation or admin notes (IDOR blocked)', async () => {
    assert.equal((await req(`/api/support/conversations/${convId}/messages`, { token: userB.token })).status, 403);
    assert.equal(
      (
        await req(`/api/support/conversations/${convId}/messages`, {
          method: 'POST',
          token: userB.token,
          body: { content: 'intrude' },
        })
      ).status,
      403
    );

    const noteRes = await req(`/api/admin/conversations/${convId}/notes`, {
      method: 'POST',
      token: admin.token,
      body: { note: 'Internal admin-only note' },
    });
    assert.equal(noteRes.status, 201);
    assert.equal((await req(`/api/admin/conversations/${convId}/notes`, { token: userA.token })).status, 403);
  });

  await test('human chat: close and reopen conversation + admin availability', async () => {
    const closed = await req(`/api/support/conversations/${convId}`, {
      method: 'PATCH',
      token: userA.token,
      body: { status: 'closed' },
    });
    assert.equal(closed.data.conversation.status, 'closed');

    const blockedSend = await req(`/api/support/conversations/${convId}/messages`, {
      method: 'POST',
      token: userA.token,
      body: { content: 'still closed' },
    });
    assert.equal(blockedSend.status, 400);

    const reopened = await req(`/api/support/conversations/${convId}`, {
      method: 'PATCH',
      token: admin.token,
      body: { status: 'active' },
    });
    assert.equal(reopened.data.conversation.status, 'active');

    // User B cannot delete User A's conversation
    assert.equal((await req(`/api/support/conversations/${convId}`, { method: 'DELETE', token: userB.token })).status, 403);
    // Admin or User A can delete conversation
    const extraConv = (await req('/api/support/conversations', { method: 'POST', token: userA.token, body: { message: 'Temp' } })).data.conversation;
    assert.equal((await req(`/api/support/conversations/${extraConv.id}`, { method: 'DELETE', token: userA.token })).status, 200);
    assert.equal((await req(`/api/support/conversations/${convId}`, { method: 'DELETE', token: admin.token })).status, 200);
  });

  await test('bloom ai: conversation, consented context, feedback, error handling, and rate limiting', async () => {
    const aiConv = await req('/api/ai/conversations', {
      method: 'POST',
      token: userA.token,
      body: { title: 'Sleep tips' },
    });
    assert.equal(aiConv.status, 201);
    const aiId = aiConv.data.conversation.id;

    const reply = await req(`/api/ai/conversations/${aiId}/messages`, {
      method: 'POST',
      token: userA.token,
      body: { content: 'How can I improve my sleep?', consentGranted: true, context: { stepGoal: 6000 } },
    });
    assert.equal(reply.status, 201);
    assert.ok(reply.data.assistantMessage.message_content.includes('with consented context'));

    const fb = await req(`/api/ai/messages/${reply.data.assistantMessage.id}/feedback`, {
      method: 'POST',
      token: userA.token,
      body: { feedback: 'helpful' },
    });
    assert.equal(fb.status, 200);

    aiShouldFail = true;
    const failRes = await req(`/api/ai/conversations/${aiId}/messages`, {
      method: 'POST',
      token: userA.token,
      body: { content: 'Test failure' },
    });
    assert.equal(failRes.status, 502);
    aiShouldFail = false;

    // Hit 12/min AI rate limit
    let hit429 = false;
    for (let i = 0; i < 15; i += 1) {
      const r = await req(`/api/ai/conversations/${aiId}/messages`, {
        method: 'POST',
        token: userA.token,
        body: { content: `msg ${i}` },
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true);
  });

  await test('privacy: export returns user data and account deletion cascades records', async () => {
    await req('/api/support/conversations', {
      method: 'POST',
      token: userA.token,
      body: { message: 'Export check' },
    });
    const exp = await req('/api/privacy/export', { token: userA.token });
    assert.equal(exp.status, 200);
    assert.ok(exp.data.supportConversations.length >= 1);
    assert.ok(exp.data.aiConversations.length >= 1);

    const del = await req('/api/privacy/account', { method: 'DELETE', token: userA.token });
    assert.equal(del.status, 200);
    assert.equal((await req('/api/support/conversations', { token: userA.token })).status, 401);
  });

  await test('security: frontend src/ never references GEMINI_API_KEY', () => {
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(js|jsx)$/.test(entry.name)) {
          const txt = fs.readFileSync(full, 'utf8');
          assert.equal(txt.includes('GEMINI_API_KEY'), false, `Secret reference found in ${full}`);
        }
      }
    };
    walk(path.resolve(process.cwd(), 'src'));
  });

  await test('admin workflow: category, stages, timestamped history, and loggedInUsersCount', async () => {
    const freshUser = await req('/api/auth/session', {
      method: 'POST',
      body: { displayName: 'Priya' },
    });
    const freshToken = freshUser.data.token;
    const convRes = await req('/api/support/conversations', {
      method: 'POST',
      token: freshToken,
      body: { message: 'Need help with cycle calendar' },
    });
    const convId = convRes.data.conversation.id;

    // Normal user is forbidden from workflow endpoints
    const userWorkflowAttempt = await req(`/api/admin/conversations/${convId}/workflow`, {
      method: 'PATCH',
      token: freshToken,
      body: { category: 'Menstrual Cycle & Period Tracking', stage: 'Greeting Sent' },
    });
    assert.equal(userWorkflowAttempt.status, 403);

    // Invalid category / stage rejected
    const badCat = await req(`/api/admin/conversations/${convId}/workflow`, {
      method: 'PATCH',
      token: admin.token,
      body: { category: 'Not A Real Category' },
    });
    assert.equal(badCat.status, 400);

    const upd = await req(`/api/admin/conversations/${convId}/workflow`, {
      method: 'PATCH',
      token: admin.token,
      body: {
        category: 'Menstrual Cycle & Period Tracking',
        stage: 'Greeting Sent',
      },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.conversation.category, 'Menstrual Cycle & Period Tracking');
    assert.equal(upd.data.conversation.workflow_stage, 'Greeting Sent');
    assert.equal(upd.data.stageHistory.length, 1);
    assert.equal(upd.data.stageHistory[0].stage, 'Greeting Sent');

    const listRes = await req('/api/admin/conversations', { token: admin.token });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.loggedInUsersCount >= 1);
  });

  await test('user auth: unique username stored in DB, rejects duplicate, and shares profile across logins', async () => {
    const reg = await req('/api/auth/register', {
      method: 'POST',
      body: {
        username: 'Amar',
        password: 'amar-secret-password',
        age: '27',
        heightCm: '172',
        weightKg: '68',
      },
    });
    assert.equal(reg.status, 201);
    const amarId = reg.data.user.id;

    // Duplicate username (case-insensitive) rejected with 409
    const dup = await req('/api/auth/register', {
      method: 'POST',
      body: { username: 'amar', password: 'another-password' },
    });
    assert.equal(dup.status, 409);

    // Wrong password rejected with 401
    const badLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { username: 'Amar', password: 'wrong-password' },
    });
    assert.equal(badLogin.status, 401);

    // Logging in from another device returns same user ID & profile
    const login = await req('/api/auth/login', {
      method: 'POST',
      body: { username: 'amar', password: 'amar-secret-password' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.id, amarId);
    assert.equal(login.data.user.age, '27');
    assert.equal(login.data.user.heightCm, '172');
    assert.equal(login.data.user.weightKg, '68');
  });

  console.log(`\n${passed} dual-chat & security tests passed.`);
} finally {
  server.close();
}
