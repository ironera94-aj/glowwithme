/**
 * Calculates sleep duration in minutes between HH:mm bedtime and HH:mm wakeTime.
 * Correctly handles sleep sessions that cross midnight (e.g., 23:30 -> 07:15 = 465 min).
 */
export function calculateSleepDurationMinutes(bedtimeHHMM, wakeTimeHHMM) {
  const bedMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(bedtimeHHMM || ''));
  const wakeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(wakeTimeHHMM || ''));
  if (!bedMatch || !wakeMatch) return 0;

  const bedMinutes = Number(bedMatch[1]) * 60 + Number(bedMatch[2]);
  const wakeMinutes = Number(wakeMatch[1]) * 60 + Number(wakeMatch[2]);

  if (wakeMinutes >= bedMinutes) {
    return wakeMinutes - bedMinutes;
  }
  // Crosses midnight
  return 24 * 60 - bedMinutes + wakeMinutes;
}

export function formatSleepDuration(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}
