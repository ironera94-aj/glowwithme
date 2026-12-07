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
 * the in-app fallback toast so reminders work reliably everywhere.
 */
export function sendWellnessNotification(title, body, onInAppFallback) {
  if (isNotificationSupported() && window.Notification.permission === 'granted') {
    try {
      new window.Notification(title, {
        body,
        tag: `lunaflow-${title}`,
      });
    } catch {
      // Fallback handled below
    }
  }
  if (typeof onInAppFallback === 'function') {
    onInAppFallback({ title, body, id: Date.now() });
  }
}
