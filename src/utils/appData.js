export const APP_PREFIX = 'lunaflow_';

/** Really removes every key this app stores (including the app-lock PIN record), instead of overwriting with defaults. */
export function clearAllAppData() {
  try {
    const keys = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(APP_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch { /* storage unavailable */ }
}
