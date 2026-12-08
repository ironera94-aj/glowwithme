import { useState, useMemo } from 'react';
import { MoonStar, Trash2, Bell } from 'lucide-react';
import { IOSGlassCard } from '../components/IOSPrimitives';
import {
  calculateSleepDurationMinutes,
  formatSleepDuration,
} from '../utils/sleepCalculations';
import { getLastNDays } from '../utils/dateKey';

export default function Sleep({
  todayKey,
  sleepLogs,
  onAddSleepLog,
  onDeleteSleepLog,
  bedtimeReminderEnabled,
  onToggleBedtimeReminder,
}) {
  const [date, setDate] = useState(todayKey);
  const [bedtime, setBedtime] = useState('22:30');
  const [wakeTime, setWakeTime] = useState('06:30');
  const [quality, setQuality] = useState(4);
  const [awakenings, setAwakenings] = useState(0);
  const [notes, setNotes] = useState('');
  const [chartDays, setChartDays] = useState(7);

  const computedMinutes = useMemo(
    () => calculateSleepDurationMinutes(bedtime, wakeTime),
    [bedtime, wakeTime]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    onAddSleepLog({
      date,
      bedtime,
      wakeTime,
      durationMinutes: computedMinutes,
      quality,
      awakenings,
      source: 'manual',
      notes: notes.trim(),
    });
    setNotes('');
  };

  const periodDays = useMemo(() => getLastNDays(chartDays), [chartDays]);
  const chartBars = useMemo(() => {
    return periodDays.map((d) => {
      const match = sleepLogs.find((s) => s.date === d.key);
      const mins = match ? match.durationMinutes : 0;
      const pct = Math.min(100, Math.round((mins / 540) * 100));
      return { ...d, mins, pct };
    });
  }, [periodDays, sleepLogs]);

  const avgMinutes = useMemo(() => {
    if (sleepLogs.length === 0) return null;
    const total = sleepLogs.reduce((s, l) => s + Number(l.durationMinutes || 0), 0);
    return Math.round(total / sleepLogs.length);
  }, [sleepLogs]);

  return (
    <div className="stack-lg fade-in-up">
      <IOSGlassCard className="stack-md">
        <div className="row-between">
          <div>
            <span className="pill-badge" style={{ color: 'var(--section-sleep)' }}>
              <MoonStar size={13} /> Rest &amp; Recovery
            </span>
            <h1 className="display-title" style={{ marginTop: 6 }}>
              Sleep Tracker
            </h1>
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={onToggleBedtimeReminder}
          >
            <Bell size={14} /> {bedtimeReminderEnabled ? 'Reminder On' : 'Reminder Off'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-md">
          <div className="quick-actions-row">
            <div className="stack-sm">
              <label className="muted-note" htmlFor="sleep-date">
                Wake-up Date
              </label>
              <input
                id="sleep-date"
                type="date"
                className="input-glass"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="stat-tile">
              <span className="stat-label">Calculated Duration</span>
              <span className="stat-value">{formatSleepDuration(computedMinutes)}</span>
              <span className="muted-note">Handles midnight crossover</span>
            </div>
          </div>

          <div className="quick-actions-row">
            <div className="stack-sm">
              <label className="muted-note" htmlFor="sleep-bedtime">
                Bedtime (IST)
              </label>
              <input
                id="sleep-bedtime"
                type="time"
                className="input-glass"
                value={bedtime}
                onChange={(e) => setBedtime(e.target.value)}
              />
            </div>

            <div className="stack-sm">
              <label className="muted-note" htmlFor="sleep-waketime">
                Wake-up Time (IST)
              </label>
              <input
                id="sleep-waketime"
                type="time"
                className="input-glass"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
              />
            </div>
          </div>

          <div className="quick-actions-row">
            <div className="stack-sm">
              <label className="muted-note" htmlFor="sleep-quality">
                Sleep Quality (1–5): <strong>{quality}</strong>
              </label>
              <input
                id="sleep-quality"
                type="range"
                min="1"
                max="5"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </div>

            <div className="stack-sm">
              <label className="muted-note" htmlFor="sleep-awakenings">
                Night Awakenings
              </label>
              <input
                id="sleep-awakenings"
                type="number"
                min="0"
                max="20"
                className="input-glass"
                value={awakenings}
                onChange={(e) => setAwakenings(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
          </div>

          <textarea
            className="input-glass"
            rows={2}
            placeholder="Optional sleep notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <button type="submit" className="btn-primary">
            Log Sleep Session ({formatSleepDuration(computedMinutes)})
          </button>
        </form>
      </IOSGlassCard>

      <IOSGlassCard className="stack-sm">
        <div className="row-between">
          <div>
            <h2 className="section-title">Sleep Duration Trends</h2>
            <p className="muted-note">
              {avgMinutes !== null
                ? `Recorded average: ${formatSleepDuration(avgMinutes)}`
                : 'Log sleep sessions to view your personal average'}
            </p>
          </div>
          <div className="row-center" style={{ gap: 6 }}>
            <button
              type="button"
              className={`filter-chip ${chartDays === 7 ? 'active' : ''}`}
              onClick={() => setChartDays(7)}
            >
              7 Days
            </button>
            <button
              type="button"
              className={`filter-chip ${chartDays === 30 ? 'active' : ''}`}
              onClick={() => setChartDays(30)}
            >
              30 Days
            </button>
          </div>
        </div>

        <div
          className="chart-bars"
          style={{ gridTemplateColumns: `repeat(${chartDays === 7 ? 7 : 15}, 1fr)` }}
        >
          {(chartDays === 7 ? chartBars : chartBars.slice(-15)).map((d) => (
            <div key={d.key} className="chart-bar-col">
              <div
                className="chart-bar-track"
                title={`${d.dateLabel}: ${formatSleepDuration(d.mins)}`}
              >
                <div className="chart-bar-fill" style={{ height: `${Math.max(6, d.pct)}%` }} />
              </div>
              {chartDays === 7 ? <span className="chart-day-label">{d.shortLabel}</span> : null}
            </div>
          ))}
        </div>
      </IOSGlassCard>

      <IOSGlassCard className="stack-sm">
        <h2 className="section-title">Sleep History</h2>
        {sleepLogs.length > 0 ? (
          <div className="history-list">
            {sleepLogs.map((entry) => (
              <div key={entry.id} className="history-item">
                <div>
                  <strong>
                    {entry.date} • {formatSleepDuration(entry.durationMinutes)}
                  </strong>{' '}
                  <span className="pill-badge" style={{ fontSize: '0.64rem', padding: '2px 7px' }}>
                    {entry.source === 'device' ? 'Device Imported' : 'Manual Entry'}
                  </span>
                  <div className="muted-note">
                    {entry.bedtime} → {entry.wakeTime} IST • Quality {entry.quality}/5 •{' '}
                    {entry.awakenings} awakening(s)
                    {entry.notes ? ` • ${entry.notes}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ color: 'var(--danger-text)' }}
                  onClick={() => onDeleteSleepLog(entry.id)}
                  aria-label={`Delete sleep log for ${entry.date}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted-note">
            No sleep sessions logged yet. Self-logged sleep times are recorded without clinical
            device claims.
          </p>
        )}
      </IOSGlassCard>
    </div>
  );
}
