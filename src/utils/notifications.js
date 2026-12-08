export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

/**
 * Triggers a native browser notification when permitted, and always invokes
 * the in-app fallback toast. When `sensitive` is true, OS/lock-screen
 * notifications display neutral text so cycle/symptom details stay private.
 */
export function sendWellnessNotification(title, body, onInAppFallback, { sensitive = false } = {}) {
  if (isNotificationSupported() && window.Notification.permission === 'granted') {
    try {
      const safeTitle = sensitive ? 'GlowWithMe Check-in' : title;
      const safeBody = sensitive
        ? 'Open the app for your scheduled daily wellness check-in.'
        : body;
      new window.Notification(safeTitle, {
        body: safeBody,
        tag: `lunaflow-${safeTitle}`,
      });
    } catch {
      // Fallback handled below
    }
  }
  if (typeof onInAppFallback === 'function') {
    onInAppFallback({ title, body, id: Date.now() });
  }
}
