const USER_TOKEN_KEY = 'lunaflow_chat_user_token';
const USER_ID_KEY = 'lunaflow_chat_user_id';
const ADMIN_TOKEN_KEY = 'lunaflow_chat_admin_token';

export function getStoredUserToken() {
  try {
    return window.localStorage.getItem(USER_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getStoredAdminToken() {
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function clearChatSessionTokens() {
  try {
    window.localStorage.removeItem(USER_TOKEN_KEY);
    window.localStorage.removeItem(USER_ID_KEY);
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export async function apiFetch(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export async function ensureUserChatSession(displayName = 'Wellness Guest') {
  const existingToken = getStoredUserToken();
  if (existingToken) {
    return existingToken;
  }
  const existingId = window.localStorage.getItem(USER_ID_KEY) || '';
  const data = await apiFetch('/api/auth/session', {
    method: 'POST',
    body: { displayName, userId: existingId },
  });
  window.localStorage.setItem(USER_TOKEN_KEY, data.token);
  window.localStorage.setItem(USER_ID_KEY, data.user.id);
  return data.token;
}

export async function signInAdmin(adminCode, displayName = 'Support Administrator') {
  const data = await apiFetch('/api/auth/admin', {
    method: 'POST',
    body: { adminCode, displayName },
  });
  window.localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
  return data;
}

export async function resetAdminPassword(currentCode, newCode) {
  return apiFetch('/api/auth/admin/reset-password', {
    method: 'POST',
    body: { currentCode, newCode },
  });
}

export async function logoutSessionTokens() {
  const userTok = getStoredUserToken();
  const adminTok = getStoredAdminToken();
  await Promise.allSettled(
    [userTok, adminTok]
      .filter(Boolean)
      .map((token) => apiFetch('/api/auth/logout', { method: 'POST', token }))
  );
  clearChatSessionTokens();
}

export function clearAdminToken() {
  try {
    const adminTok = getStoredAdminToken();
    if (adminTok) {
      apiFetch('/api/auth/logout', { method: 'POST', token: adminTok }).catch(() => {});
    }
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function connectChatWebSocket(token, { onEvent, onStatusChange } = {}) {
  if (!token || typeof window === 'undefined') return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${proto}//${window.location.host}/ws/chat?token=${encodeURIComponent(token)}`;
  let ws = null;
  let closedByCaller = false;
  let reconnectTimer = null;

  const connect = () => {
    if (closedByCaller) return;
    ws = new WebSocket(wsUrl);
    ws.onopen = () => onStatusChange?.('connected');
    ws.onmessage = (evt) => {
      try {
        onEvent?.(JSON.parse(evt.data));
      } catch {
        // ignore malformed frame
      }
    };
    ws.onclose = () => {
      onStatusChange?.('disconnected');
      if (!closedByCaller) {
        reconnectTimer = window.setTimeout(connect, 3000);
      }
    };
    ws.onerror = () => {
      onStatusChange?.('disconnected');
    };
  };

  connect();

  return {
    send(payload) {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
      }
    },
    close() {
      closedByCaller = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    },
  };
}
