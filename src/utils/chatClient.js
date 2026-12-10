const USER_TOKEN_KEY = 'lunaflow_chat_user_token';
const USER_ID_KEY = 'lunaflow_chat_user_id';
const ADMIN_TOKEN_KEY = 'lunaflow_chat_admin_token';
const API_BASE_KEY = 'lunaflow_api_base_url';
const DEFAULT_PROD_API_BASE_URL = 'https://glowwithme-chat-server.onrender.com';
const REQUEST_TIMEOUT_MS = 25000;
const MAX_WS_RETRIES = 3;

export function getApiBaseUrl() {
  try {
    const stored = window.localStorage.getItem(API_BASE_KEY) || '';
    const envUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '';
    const isLocalHttp =
      typeof window !== 'undefined' &&
      window.location?.protocol === 'http:' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const fallback = !isLocalHttp ? DEFAULT_PROD_API_BASE_URL : '';
    return String(stored || envUrl || fallback).trim().replace(/\/+$/, '');
  } catch {
    return DEFAULT_PROD_API_BASE_URL;
  }
}

export function setApiBaseUrl(url) {
  try {
    const clean = String(url || '').trim().replace(/\/+$/, '');
    if (clean) {
      window.localStorage.setItem(API_BASE_KEY, clean);
    } else {
      window.localStorage.removeItem(API_BASE_KEY);
    }
  } catch {
    // ignore
  }
}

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

export function clearChatSessionTokens({ clearUserId = false } = {}) {
  try {
    window.localStorage.removeItem(USER_TOKEN_KEY);
    if (clearUserId) {
      window.localStorage.removeItem(USER_ID_KEY);
    }
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export async function apiFetch(path, { method = 'GET', body, token, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const baseUrl = getApiBaseUrl();
  const targetUrl = path.startsWith('/') && baseUrl ? `${baseUrl}${path}` : path;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(targetUrl, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    throw new Error(
      isTimeout
        ? 'Server request timed out. Please check your connection or backend URL.'
        : 'Unable to reach the GlowWithMe server. Check your connection or backend URL.'
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallbackMsg =
      res.status === 404
        ? 'Chat backend server is not connected. Open Support Center → Configure Server URL or run the server locally.'
        : `Request failed (${res.status})`;
    const err = new Error(data.error || fallbackMsg);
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

export async function registerUserAccount({ username, password, age = '', heightCm = '', weightKg = '' }) {
  const data = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: { username, password, age, heightCm, weightKg },
  });
  window.localStorage.setItem(USER_TOKEN_KEY, data.token);
  window.localStorage.setItem(USER_ID_KEY, data.user.id);
  return data;
}

export async function loginUserAccount({ username, password }) {
  const data = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  window.localStorage.setItem(USER_TOKEN_KEY, data.token);
  window.localStorage.setItem(USER_ID_KEY, data.user.id);
  return data;
}

export async function resetUserAccountPassword({ username, newPassword }) {
  return apiFetch('/api/auth/reset-password', {
    method: 'POST',
    body: { username, newPassword },
  });
}

export async function signInAdmin(adminCode, displayName = 'admin') {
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
  const baseUrl = getApiBaseUrl();
  let wsUrl = '';
  if (baseUrl) {
    const wsBase = baseUrl.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    wsUrl = `${wsBase}/ws/chat?token=${encodeURIComponent(token)}`;
  } else {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    wsUrl = `${proto}//${window.location.host}/ws/chat?token=${encodeURIComponent(token)}`;
  }

  let ws = null;
  let closedByCaller = false;
  let reconnectTimer = null;
  let failedAttempts = 0;

  const connect = () => {
    if (closedByCaller) return;
    ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      failedAttempts = 0;
      onStatusChange?.('connected');
    };
    ws.onmessage = (evt) => {
      try {
        onEvent?.(JSON.parse(evt.data));
      } catch {
        // ignore malformed frame
      }
    };
    ws.onclose = () => {
      onStatusChange?.('disconnected');
      if (!closedByCaller && failedAttempts < MAX_WS_RETRIES) {
        failedAttempts += 1;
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
