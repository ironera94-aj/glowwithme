import { useState, useMemo } from 'react';
import { Stethoscope, Plus, Trash2, Pencil, Check, X } from 'lucide-react';
import { IOSGlassCard } from '../components/IOSPrimitives';
import { getLastNDays, getISTHourMinute } from '../utils/dateKey';

const PREDEFINED_SYMPTOMS = [
  { category: 'Physical', items: ['Cramps', 'Headaches', 'Breast tenderness', 'Pelvic discomfort'] },
  { category: 'Skin', items: ['Acne', 'Oily skin', 'Dryness'] },
  { category: 'Hair-related', items: ['Hair fall', 'Facial hair growth'] },
  { category: 'Energy & Fatigue', items: ['Fatigue', 'Low energy', 'Brain fog'] },
  { category: 'Digestive', items: ['Bloating', 'Nausea', 'Cravings'] },
  { category: 'Other', items: ['Hot flashes', 'Restlessness'] },
];

const CATEGORIES = ['Physical', 'Skin', 'Hair-related', 'Energy & Fatigue', 'Digestive', 'Other'];

export default function Symptoms({
  todayKey,
  symptomsByDay,
  cycleLogs = {},
  customSymptoms,
  onAddSymptom,
  onUpdateSymptom,
  onDeleteSymptom,
  onAddCustomSymptom,
}) {
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedCategory, setSelectedCategory] = useState('Physical');
  const [symptomName, setSymptomName] = useState('Cramps');
  const [severity, setSeverity] = useState(2);
  const [time, setTime] = useState(() => getISTHourMinute().hhmm);
  const [notes, setNotes] = useState('');
  const [newCustomName, setNewCustomName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editSeverity, setEditSeverity] = useState(2);
  const [editNotes, setEditNotes] = useState('');
  const [chartDays, setChartDays] = useState(7);

  const availableForCategory = useMemo(() => {
    const base = PREDEFINED_SYMPTOMS.find((c) => c.category === selectedCategory)?.items || [];
    const custom = (customSymptoms || [])
      .filter((c) => c.category === selectedCategory)
      .map((c) => c.name);
    return [...new Set([...base, ...custom])];
  }, [selectedCategory, customSymptoms]);

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    const list = PREDEFINED_SYMPTOMS.find((c) => c.category === cat)?.items || [];
    setSymptomName(list[0] || '');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!symptomName.trim()) return;
    onAddSymptom(selectedDate, {
      category: selectedCategory,
      name: symptomName.trim(),
      severity,
      time,
      notes: notes.trim(),
    });
    setNotes('');
  };

  const handleCreateCustom = () => {
    const cleaned = newCustomName.trim();
    if (!cleaned) return;
    onAddCustomSymptom({ name: cleaned, category: selectedCategory });
    setSymptomName(cleaned);
    setNewCustomName('');
  };

  const dayEntries = symptomsByDay[selectedDate] || [];

  const periodDays = useMemo(() => getLastNDays(chartDays), [chartDays]);
  const trendBars = useMemo(() => {
    return periodDays.map((d) => {
      const list = symptomsByDay[d.key] || [];
      const avg =
        list.length > 0
          ? list.reduce((s, item) => s + Number(item.severity || 0), 0) / list.length
          : 0;
      return { ...d, count: list.length, avg };
    });
  }, [periodDays, symptomsByDay]);

  const cycleComparison = useMemo(() => {
    let onPeriodDays = 0;
    let onOtherDays = 0;
    for (const [dayKey, list] of Object.entries(symptomsByDay || {})) {
      const c = cycleLogs[dayKey];
      const isPeriod = Boolean(c && (c.isPeriodStart || c.isPeriodEnd || (c.flow && c.flow !== 'none')));
      if (isPeriod) onPeriodDays += list.length;
      else onOtherDays += list.length;
    }
    return { onPeriodDays, onOtherDays };
  }, [symptomsByDay, cycleLogs]);

  return (
    <div className="stack-lg fade-in-up">
      <IOSGlassCard className="stack-md">
        <div className="row-between">
          <div>
            <span className="pill-badge">
              <Stethoscope size={13} /> Daily Symptom Journal
            </span>
            <h1 className="display-title" style={{ marginTop: 6 }}>
              Symptom Tracker
            </h1>
          </div>
          <input
            type="date"
            className="input-glass"
            style={{ width: 'auto' }}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Symptom log date"
          />
        </div>

        <div className="yoga-filter-row">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-chip ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => handleCategoryChange(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="stack-md">
          <div className="row-center" style={{ flexWrap: 'wrap', gap: 7 }}>
            {availableForCategory.map((item) => (
              <button
                key={item}
                type="button"
                className={`filter-chip ${symptomName === item ? 'active' : ''}`}
                onClick={() => setSymptomName(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="row-center" style={{ gap: 8 }}>
            <input
              type="text"
              className="input-glass"
              placeholder={`Add custom ${selectedCategory.toLowerCase()} symptom...`}
              value={newCustomName}
              onChange={(e) => setNewCustomName(e.target.value)}
            />
            <button type="button" className="btn-secondary" onClick={handleCreateCustom}>
              <Plus size={14} /> Add
            </button>
          </div>

          <div className="quick-actions-row">
            <div className="stack-sm">
              <label className="muted-note" htmlFor="sym-severity">
                Severity (0–5): <strong>{severity}</strong>
              </label>
              <input
                id="sym-severity"
                type="range"
                min="0"
                max="5"
                value={severity}
                onChange={(e) => setSeverity(Number(e.target.value))}
              />
            </div>

            <div className="stack-sm">
              <label className="muted-note" htmlFor="sym-time">
                Time (IST)
              </label>
              <input
                id="sym-time"
                type="time"
                className="input-glass"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <textarea
            className="input-glass"
            rows={2}
            placeholder="Optional symptom notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <button type="submit" className="btn-primary">
            Log {symptomName}
          </button>
        </form>
      </IOSGlassCard>

      {/* Entries for selected date */}
      <IOSGlassCard className="stack-sm">
        <h2 className="section-title">Entries for {selectedDate}</h2>
        {dayEntries.length > 0 ? (
          dayEntries.map((entry) =>
            editingId === entry.id ? (
              <div key={entry.id} className="history-item" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div className="row-between">
                  <strong>{entry.name}</strong>
                  <div className="row-center">
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        onUpdateSymptom(selectedDate, entry.id, {
                          severity: editSeverity,
                          notes: editNotes,
                        });
                        setEditingId(null);
                      }}
                    >
                      <Check size={14} /> Save
                    </button>
                    <button type="button" className="btn-ghost" onClick={() => setEditingId(null)}>
                      <X size={14} />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="5"
                  value={editSeverity}
                  onChange={(e) => setEditSeverity(Number(e.target.value))}
                />
                <input
                  type="text"
                  className="input-glass"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
              </div>
            ) : (
              <div key={entry.id} className="history-item">
                <div>
                  <strong>{entry.name}</strong>{' '}
                  <span className="pill-badge" style={{ fontSize: '0.66rem' }}>
                    {entry.category} • {entry.severity}/5
                  </span>
                  <div className="muted-note">
                    {entry.time} IST {entry.notes ? `• ${entry.notes}` : ''}
                  </div>
                </div>
                <div className="row-center" style={{ gap: 4 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setEditingId(entry.id);
                      setEditSeverity(entry.severity);
                      setEditNotes(entry.notes || '');
                    }}
                    aria-label={`Edit ${entry.name}`}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ color: 'var(--danger-text)' }}
                    onClick={() => onDeleteSymptom(selectedDate, entry.id)}
                    aria-label={`Delete ${entry.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          )
        ) : (
          <p className="muted-note">No symptoms logged for {selectedDate}.</p>
        )}
      </IOSGlassCard>

      {/* Weekly / Monthly Chart */}
      <IOSGlassCard className="stack-sm">
        <div className="row-between">
          <h2 className="section-title">Symptom Frequency &amp; Severity</h2>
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
              <div className="chart-bar-track" title={`${d.dateLabel}: ${d.count} logged, avg ${d.avg.toFixed(1)}/5`}>
                <div
                  className="chart-bar-fill"
                  style={{ height: `${Math.max(6, Math.round((d.avg / 5) * 100))}%` }}
                />
              </div>
              {chartDays === 7 ? <span className="chart-day-label">{d.shortLabel}</span> : null}
            </div>
          ))}
        </div>

        <div className="quick-actions-row">
          <div className="stat-tile">
            <span className="stat-label">On Recorded Period Days</span>
            <span className="stat-value">{cycleComparison.onPeriodDays}</span>
            <span className="muted-note">logged symptom(s)</span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">On Other Days</span>
            <span className="stat-value">{cycleComparison.onOtherDays}</span>
            <span className="muted-note">logged symptom(s)</span>
          </div>
        </div>

        <p className="muted-note">
          Symptom logs and cycle comparisons are personal observations only and do not diagnose
          conditions or infer hormone levels.
        </p>
      </IOSGlassCard>
    </div>
  );
}
