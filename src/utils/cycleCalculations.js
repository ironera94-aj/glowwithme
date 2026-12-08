import { IST_TIMEZONE } from './dateKey.js';

const MS_PER_DAY = 86_400_000;

export function parseDateKeyToUTC(dateKey) {
  const [y, m, d] = String(dateKey).split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function addDaysToDateKey(dateKey, deltaDays) {
  const utc = parseDateKeyToUTC(dateKey) + deltaDays * MS_PER_DAY;
  const d = new Date(utc);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDays(startKey, endKey) {
  return Math.round((parseDateKeyToUTC(endKey) - parseDateKeyToUTC(startKey)) / MS_PER_DAY);
}

export function getMonthMatrix(year, monthIndex) {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = firstDay.getUTCDay(); // 0=Sun
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

  const cells = [];
  for (let i = 0; i < startWeekday; i += 1) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const mStr = String(monthIndex + 1).padStart(2, '0');
    const dStr = String(d).padStart(2, '0');
    cells.push(`${year}-${mStr}-${dStr}`);
  }
  return cells;
}

export function getCurrentISTYearMonth(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  return {
    year: Number(parts.find((p) => p.type === 'year')?.value || date.getFullYear()),
    monthIndex: Number(parts.find((p) => p.type === 'month')?.value || date.getMonth() + 1) - 1,
  };
}

/**
 * Groups recorded period days into distinct period episodes and derives cycle lengths.
 * Never invents missing dates or assumes a 28-day cycle.
 */
export function computeCyclesFromLogs(logsByDate = {}) {
  const periodDates = Object.keys(logsByDate)
    .filter((k) => {
      const entry = logsByDate[k];
      return entry && (entry.isPeriodStart || entry.isPeriodEnd || (entry.flow && entry.flow !== 'none'));
    })
    .sort();

  if (periodDates.length === 0) {
    return { periods: [], cycleLengths: [] };
  }

  const periods = [];
  let current = {
    startDate: periodDates[0],
    endDate: periodDates[0],
    days: [periodDates[0]],
  };

  for (let i = 1; i < periodDates.length; i += 1) {
    const prev = periodDates[i - 1];
    const next = periodDates[i];
    const gap = diffDays(prev, next);
    const explicitStart = Boolean(logsByDate[next]?.isPeriodStart);
    if (gap <= 2 && !explicitStart) {
      current.endDate = next;
      current.days.push(next);
    } else {
      periods.push({
        ...current,
        durationDays: diffDays(current.startDate, current.endDate) + 1,
      });
      current = { startDate: next, endDate: next, days: [next] };
    }
  }
  periods.push({
    ...current,
    durationDays: diffDays(current.startDate, current.endDate) + 1,
  });

  const cycleLengths = [];
  for (let i = 1; i < periods.length; i += 1) {
    const len = diffDays(periods[i - 1].startDate, periods[i].startDate);
    if (len >= 12 && len <= 180) {
      cycleLengths.push(len);
    }
  }

  return { periods, cycleLengths };
}

/**
 * Computes cycle summary and optional estimates strictly from recorded user history.
 */
export function computeCycleSummary(logsByDate = {}, predictionsEnabled = true) {
  const { periods, cycleLengths } = computeCyclesFromLogs(logsByDate);

  if (periods.length === 0) {
    return {
      hasData: false,
      periods: [],
      lastPeriod: null,
      cycleLengths: [],
      averageCycleLength: null,
      averagePeriodDuration: null,
      isIrregular: false,
      confidence: 'insufficient',
      estimatedNextPeriodStart: null,
      estimatedOvulationStart: null,
      estimatedOvulationEnd: null,
      limitationNote:
        'Insufficient cycle history. Log at least 2 separate period starts to calculate cycle lengths and personal estimates.',
    };
  }

  const lastPeriod = periods[periods.length - 1];
  const avgDuration = Math.round(
    periods.reduce((sum, p) => sum + p.durationDays, 0) / periods.length
  );

  if (cycleLengths.length === 0) {
    return {
      hasData: true,
      periods,
      lastPeriod,
      cycleLengths: [],
      averageCycleLength: null,
      averagePeriodDuration: avgDuration,
      isIrregular: false,
      confidence: 'insufficient',
      estimatedNextPeriodStart: null,
      estimatedOvulationStart: null,
      estimatedOvulationEnd: null,
      limitationNote:
        'Only 1 period recorded so far. Cycle length and estimates require at least 2 recorded cycles (no 28-day default is assumed).',
    };
  }

  const avgCycle = Math.round(
    cycleLengths.reduce((sum, len) => sum + len, 0) / cycleLengths.length
  );
  const minLen = Math.min(...cycleLengths);
  const maxLen = Math.max(...cycleLengths);
  const isIrregular = maxLen - minLen > 7 || minLen < 21 || maxLen > 35;

  const confidence =
    cycleLengths.length >= 3 && !isIrregular
      ? 'moderate'
      : 'low';

  let estimatedNextPeriodStart = null;
  let estimatedOvulationStart = null;
  let estimatedOvulationEnd = null;

  if (predictionsEnabled) {
    estimatedNextPeriodStart = addDaysToDateKey(lastPeriod.startDate, avgCycle);
    // Estimate window ~14 days prior to estimated next period; never confirms ovulation
    const approxOvu = addDaysToDateKey(estimatedNextPeriodStart, -14);
    estimatedOvulationStart = addDaysToDateKey(approxOvu, -2);
    estimatedOvulationEnd = addDaysToDateKey(approxOvu, 2);
  }

  const limitationNote = isIrregular
    ? `Your recorded cycles vary (${minLen}–${maxLen} days). Estimates are wide approximations only and do not confirm ovulation or predict exact dates.`
    : `Estimates are based on your ${cycleLengths.length} recorded cycle(s) (avg ${avgCycle} days) and do not confirm ovulation or hormonal status.`;

  return {
    hasData: true,
    periods,
    lastPeriod,
    cycleLengths,
    averageCycleLength: avgCycle,
    averagePeriodDuration: avgDuration,
    isIrregular,
    confidence,
    estimatedNextPeriodStart,
    estimatedOvulationStart,
    estimatedOvulationEnd,
    limitationNote,
  };
}

/**
 * Returns visual phase for a given calendar date:
 * 'menstrual' | 'follicular' | 'ovulatory' | 'luteal' | null
 */
export function getPhaseForDate(dateKey, logsByDate, summary, predictionsEnabled) {
  const entry = logsByDate[dateKey];
  if (entry && (entry.isPeriodStart || entry.isPeriodEnd || (entry.flow && entry.flow !== 'none'))) {
    return 'menstrual';
  }
  if (!predictionsEnabled || !summary?.lastPeriod || !summary?.averageCycleLength) {
    return null;
  }

  const daysSinceLastStart = diffDays(summary.lastPeriod.startDate, dateKey);
  if (daysSinceLastStart < 0 || daysSinceLastStart >= summary.averageCycleLength) {
    return null;
  }

  if (
    summary.estimatedOvulationStart &&
    summary.estimatedOvulationEnd &&
    dateKey >= summary.estimatedOvulationStart &&
    dateKey <= summary.estimatedOvulationEnd
  ) {
    return 'ovulatory';
  }

  if (summary.estimatedOvulationEnd && dateKey > summary.estimatedOvulationEnd) {
    return 'luteal';
  }

  if (daysSinceLastStart >= (summary.lastPeriod.durationDays || 5)) {
    return 'follicular';
  }

  return null;
}
