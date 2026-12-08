import { useState, useMemo } from 'react';
import { Smile, Trash2 } from 'lucide-react';
import { IOSGlassCard } from '../components/IOSPrimitives';
import { getLastNDays, getISTHourMinute } from '../utils/dateKey';

const MOOD_OPTIONS = [
  { mood: 'Happy', emoji: '😊' },
  { mood: 'Calm', emoji: '😌' },
  { mood: 'Neutral', emoji: '😐' },
  { mood: 'Anxious', emoji: '😟' },
  { mood: 'Sad', emoji: '😔' },
  { mood: 'Irritable', emoji: '😤' },
  { mood: 'Stressed', emoji: '😣' },
];

export default function Mood({
  todayKey,
  moodsByDay,
  onAddMood,
  onDeleteMood,
}) {
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [mood, setMood] = useState('Calm');
  const [intensity, setIntensity] = useState(3);
  const [stress, setStress] = useState(2);
  const [triggers, setTriggers] = useState('');
  const [notes, setNotes] = useState('');
  const [chartDays, setChartDays] = useState(7);

  const handleSubmit = (e) => {
    e.preventDefault();
    onAddMood(selectedDate, {
      mood,
      intensity,
      stress,
      triggers: triggers.trim(),
      notes: notes.trim(),
      time: getISTHourMinute().hhmm,
    });
    setTriggers('');
    setNotes('');
  };

  const dayEntries = moodsByDay[selectedDate] || [];
  const periodDays = useMemo(() => getLastNDays(chartDays), [chartDays]);

  const trendBars = useMemo(() => {
    return periodDays.map((d) => {
      const list = moodsByDay[d.key] || [];
      const avgStress =
        list.length > 0
          ? list.reduce((s, x) => s + Number(x.stress || 0), 0) / list.length
          : 0;
      const avgIntensity =
        list.length > 0
          ? list.reduce((s, x) => s + Number(x.intensity || 0), 0) / list.length
          : 0;
      return { ...d, count: list.length, avgStress, avgIntensity };
    });
  }, [periodDays, moodsByDay]);

  return (
    <div className="stack-lg fade-in-up">
      <IOSGlassCard className="stack-md">
        <div className="row-between">
          <div>
            <span className="pill-badge" style={{ color: 'var(--section-mood)' }}>
              <Smile size={13} /> Daily Mood Journal
            </span>
            <h1 className="display-title" style={{ marginTop: 6 }}>
              Mood &amp; Stress Check-in
            </h1>
          </div>
          <input
            type="date"
            className="input-glass"
            style={{ width: 'auto' }}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Mood log date"
          />
        </div>

        <p className="subtitle">
          A calm, non-judgmental space to notice how you feel throughout the day.
        </p>

        <form onSubmit={handleSubmit} className="stack-md">
          <div className="row-center" style={{ flexWrap: 'wrap', gap: 8 }}>
            {MOOD_OPTIONS.map((opt) => {
              const active = mood === opt.mood;
              return (
                <button
                  key={opt.mood}
                  type="button"
                  className={`filter-chip ${active ? 'active' : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => setMood(opt.mood)}
                >
                  <span style={{ fontSize: '1rem' }}>{opt.emoji}</span>
                  <span>{opt.mood}</span>
                </button>
              );
            })}
          </div>

          <div className="quick-actions-row">
            <div className="stack-sm">
              <label className="muted-note" htmlFor="mood-intensity">
                Mood Intensity (1–5): <strong>{intensity}</strong>
              </label>
              <input
                id="mood-intensity"
                type="range"
                min="1"
                max="5"
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
              />
            </div>

            <div className="stack-sm">
              <label className="muted-note" htmlFor="mood-stress">
                Stress Level (1–5): <strong>{stress}</strong>
              </label>
              <input
                id="mood-stress"
                type="range"
                min="1"
                max="5"
                value={stress}
                onChange={(e) => setStress(Number(e.target.value))}
              />
            </div>
          </div>

          <input
            type="text"
            className="input-glass"
            placeholder="Optional triggers (e.g. poor sleep, work deadline)"
            value={triggers}
            onChange={(e) => setTriggers(e.target.value)}
          />

          <textarea
            className="input-glass"
            rows={2}
            placeholder="Optional personal reflection..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <button type="submit" className="btn-primary">
            Log {mood} Mood
          </button>
        </form>
      </IOSGlassCard>

      <IOSGlassCard className="stack-sm">
        <h2 className="section-title">Mood History for {selectedDate}</h2>
        {dayEntries.length > 0 ? (
          dayEntries.map((entry) => {
            const emoji = MOOD_OPTIONS.find((m) => m.mood === entry.mood)?.emoji || '✨';
            return (
              <div key={entry.id} className="history-item">
                <div>
                  <strong>
                    {emoji} {entry.mood}
                  </strong>{' '}
                  <span className="pill-badge" style={{ fontSize: '0.66rem' }}>
                    Intensity {entry.intensity}/5 • Stress {entry.stress}/5
                  </span>
                  <div className="muted-note">
                    {entry.time} IST
                    {entry.triggers ? ` • Trigger: ${entry.triggers}` : ''}
                    {entry.notes ? ` • ${entry.notes}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ color: 'var(--danger-text)' }}
                  onClick={() => onDeleteMood(selectedDate, entry.id)}
                  aria-label={`Delete ${entry.mood} entry`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })
        ) : (
          <p className="muted-note">No mood check-ins logged for {selectedDate}.</p>
        )}
      </IOSGlassCard>

      <IOSGlassCard className="stack-sm">
        <div className="row-between">
          <h2 className="section-title">Mood &amp; Stress Trends</h2>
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
          {(chartDays === 7 ? trendBars : trendBars.slice(-15)).map((d) => (
            <div key={d.key} className="chart-bar-col">
              <div
                className="chart-bar-track"
                title={`${d.dateLabel}: ${d.count} check-in(s), avg stress ${d.avgStress.toFixed(1)}/5`}
              >
                <div
                  className="chart-bar-fill"
                  style={{ height: `${Math.max(6, Math.round((d.avgIntensity / 5) * 100))}%` }}
                />
              </div>
              {chartDays === 7 ? <span className="chart-day-label">{d.shortLabel}</span> : null}
            </div>
          ))}
        </div>
      </IOSGlassCard>
    </div>
  );
}
