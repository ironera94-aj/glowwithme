export const IST_TIMEZONE = 'Asia/Kolkata';

export function getTodayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

export function getISTHourMinute(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === 'hour')?.value || '00';
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  return { hour: Number(hour), minute: Number(minute), hhmm: `${hour}:${minute}` };
}

export function getLastNDays(n = 7) {
  const result = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 86400000);
    result.push({
      key: getTodayKey(d),
      shortLabel: d.toLocaleDateString('en-IN', {
        timeZone: IST_TIMEZONE,
        weekday: 'short',
      }),
      dateLabel: d.toLocaleDateString('en-IN', {
        timeZone: IST_TIMEZONE,
        month: 'short',
        day: 'numeric',
      }),
    });
  }
  return result;
}

export function formatTimeShort(isoOrTimestamp) {
  try {
    return `${new Date(isoOrTimestamp).toLocaleTimeString('en-IN', {
      timeZone: IST_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })} IST`;
  } catch {
    return '';
  }
}
