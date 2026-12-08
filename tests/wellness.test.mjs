import assert from 'node:assert/strict';
import {
  addDaysToDateKey,
  diffDays,
  getMonthMatrix,
  computeCycleSummary,
  getPhaseForDate,
} from '../src/utils/cycleCalculations.js';
import {
  calculateSleepDurationMinutes,
  formatSleepDuration,
} from '../src/utils/sleepCalculations.js';
import {
  sanitizeCycleLogs,
  sanitizeSymptomsByDay,
  sanitizeMoodsByDay,
  sanitizeSleepLogs,
} from '../src/utils/sanitize.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('PASS -', name);
}

test('calendar: addDaysToDateKey & diffDays handle month/year boundaries', () => {
  assert.equal(addDaysToDateKey('2026-12-30', 3), '2027-01-02');
  assert.equal(diffDays('2026-02-27', '2026-03-02'), 3);
  const feb2026 = getMonthMatrix(2026, 1).filter(Boolean);
  assert.equal(feb2026.length, 28);
});

test('cycle: insufficient data state never assumes a 28-day cycle', () => {
  const empty = computeCycleSummary({}, true);
  assert.equal(empty.hasData, false);
  assert.equal(empty.averageCycleLength, null);
  assert.equal(empty.estimatedNextPeriodStart, null);

  const onePeriod = computeCycleSummary(
    {
      '2026-11-01': { isPeriodStart: true, flow: 'medium' },
      '2026-11-02': { flow: 'medium' },
      '2026-11-03': { isPeriodEnd: true, flow: 'light' },
    },
    true
  );
  assert.equal(onePeriod.hasData, true);
  assert.equal(onePeriod.lastPeriod.durationDays, 3);
  assert.equal(onePeriod.averageCycleLength, null);
  assert.equal(onePeriod.confidence, 'insufficient');
});

test('cycle: irregular cycle lengths detected and predictions disabled respected', () => {
  const logs = {
    '2026-08-01': { isPeriodStart: true, flow: 'medium' },
    '2026-08-02': { flow: 'medium' },
    '2026-08-03': { isPeriodEnd: true, flow: 'light' },
    '2026-09-02': { isPeriodStart: true, flow: 'heavy' }, // 32d
    '2026-09-03': { flow: 'medium' },
    '2026-09-04': { isPeriodEnd: true, flow: 'light' },
    '2026-10-16': { isPeriodStart: true, flow: 'medium' }, // 44d (irregular)
  };
  const withPred = computeCycleSummary(logs, true);
  assert.equal(withPred.isIrregular, true);
  assert.equal(withPred.averageCycleLength, 38);
  assert.ok(withPred.estimatedNextPeriodStart);

  const noPred = computeCycleSummary(logs, false);
  assert.equal(noPred.estimatedNextPeriodStart, null);
  assert.equal(getPhaseForDate('2026-10-25', logs, noPred, false), null);
  assert.equal(getPhaseForDate('2026-10-16', logs, noPred, false), 'menstrual');
});

test('sleep: handles sessions crossing midnight and same-day naps', () => {
  assert.equal(calculateSleepDurationMinutes('23:30', '07:15'), 465);
  assert.equal(formatSleepDuration(465), '7h 45m');
  assert.equal(calculateSleepDurationMinutes('13:00', '14:30'), 90);
});

test('sanitizers: cycle, symptom, mood, and sleep logs reject malformed input', () => {
  const c = sanitizeCycleLogs({
    '2026-12-08': { isPeriodStart: true, flow: 'heavy', spotting: 'yes', notes: 'ok' },
    'bad-date': { flow: 'light' },
  });
  assert.deepEqual(Object.keys(c), ['2026-12-08']);
  assert.equal(c['2026-12-08'].spotting, false);

  const s = sanitizeSymptomsByDay({
    '2026-12-08': [{ name: 'Cramps', category: 'Physical', severity: 99, time: '99:99' }, { name: '' }],
  });
  assert.equal(s['2026-12-08'].length, 1);
  assert.equal(s['2026-12-08'][0].severity, 5);
  assert.equal(s['2026-12-08'][0].time, '12:00');

  const m = sanitizeMoodsByDay({
    '2026-12-08': [{ mood: 'InvalidMood', intensity: 0, stress: 10 }],
  });
  assert.equal(m['2026-12-08'][0].mood, 'Neutral');
  assert.equal(m['2026-12-08'][0].intensity, 1);
  assert.equal(m['2026-12-08'][0].stress, 5);

  const sl = sanitizeSleepLogs([
    { date: '2026-12-08', bedtime: '23:00', wakeTime: '07:00', durationMinutes: 480, quality: 5, awakenings: 1 },
    { date: 'invalid', bedtime: '23:00', wakeTime: '07:00' },
  ]);
  assert.equal(sl.length, 1);
  assert.equal(sl[0].durationMinutes, 480);
});

console.log(`\n${passed} wellness tests passed.`);
