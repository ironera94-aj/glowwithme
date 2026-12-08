import { useState, useMemo } from 'react';
import {
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Info,
  Droplet,
} from 'lucide-react';
import { IOSGlassCard, IOSSegmentedControl, IOSSwitch } from '../components/IOSPrimitives';
import {
  getMonthMatrix,
  getCurrentISTYearMonth,
  computeCycleSummary,
  getPhaseForDate,
  addDaysToDateKey,
} from '../utils/cycleCalculations';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PHASE_META = {
  menstrual: { label: 'Menstrual', color: 'var(--cycle-menstrual)' },
  follicular: { label: 'Follicular', color: 'var(--cycle-follicular)' },
  ovulatory: { label: 'Ovulatory (est.)', color: 'var(--cycle-ovulatory)' },
  luteal: { label: 'Luteal (est.)', color: 'var(--cycle-luteal)' },
};

export default function CycleCalendar({
  todayKey,
  cycleLogs,
  cycleSettings,
  onSaveDayLog,
  onDeleteDayLog,
  onTogglePredictions,
}) {
  const initialYM = getCurrentISTYearMonth();
  const [viewMode, setViewMode] = useState('monthly');
  const [year, setYear] = useState(initialYM.year);
  const [monthIndex, setMonthIndex] = useState(initialYM.monthIndex);
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const predictionsEnabled = cycleSettings?.predictionsEnabled !== false;

  const summary = useMemo(
    () => computeCycleSummary(cycleLogs, predictionsEnabled),
    [cycleLogs, predictionsEnabled]
  );

  const monthCells = useMemo(() => getMonthMatrix(year, monthIndex), [year, monthIndex]);

  const weekCells = useMemo(() => {
    const start = addDaysToDateKey(selectedDate, -3);
    return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(start, i));
  }, [selectedDate]);

  const activeEntry = cycleLogs[selectedDate] || {
    isPeriodStart: false,
    isPeriodEnd: false,
    flow: 'none',
    spotting: false,
    notes: '',
  };

  const [draftFlow, setDraftFlow] = useState(activeEntry.flow);
  const [draftStart, setDraftStart] = useState(activeEntry.isPeriodStart);
  const [draftEnd, setDraftEnd] = useState(activeEntry.isPeriodEnd);
  const [draftSpotting, setDraftSpotting] = useState(activeEntry.spotting);
  const [draftNotes, setDraftNotes] = useState(activeEntry.notes);

  const selectDate = (dateKey) => {
    setSelectedDate(dateKey);
    const e = cycleLogs[dateKey] || {
      isPeriodStart: false,
      isPeriodEnd: false,
      flow: 'none',
      spotting: false,
      notes: '',
    };
    setDraftFlow(e.flow || 'none');
    setDraftStart(Boolean(e.isPeriodStart));
    setDraftEnd(Boolean(e.isPeriodEnd));
    setDraftSpotting(Boolean(e.spotting));
    setDraftNotes(e.notes || '');
  };

  const handlePrevMonth = () => {
    if (monthIndex === 0) {
      setYear((y) => y - 1);
      setMonthIndex(11);
    } else {
      setMonthIndex((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (monthIndex === 11) {
      setYear((y) => y + 1);
      setMonthIndex(0);
    } else {
      setMonthIndex((m) => m + 1);
    }
  };

  const monthTitle = new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString('en-IN', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  });

  const handleSaveEntry = (e) => {
    e.preventDefault();
    onSaveDayLog(selectedDate, {
      isPeriodStart: draftStart,
      isPeriodEnd: draftEnd,
      flow: draftFlow,
      spotting: draftSpotting,
      notes: draftNotes,
    });
  };

  const displayedCells = viewMode === 'monthly' ? monthCells : weekCells;

  return (
    <div className="stack-lg fade-in-up">
      <IOSGlassCard className="stack-md">
        <div className="row-between">
          <div>
            <span className="pill-badge" style={{ color: 'var(--cycle-menstrual)' }}>
              <CalendarHeart size={13} /> Cycle Calendar
            </span>
            <h1 className="display-title" style={{ marginTop: 6 }}>
              Cycle &amp; Phase Log
            </h1>
          </div>
          <IOSSegmentedControl
            ariaLabel="Calendar view mode"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'monthly', label: 'Month' },
              { value: 'weekly', label: 'Week' },
            ]}
          />
        </div>

        {/* Phase Legend */}
        <div className="row-center" style={{ flexWrap: 'wrap', gap: 10 }}>
          {Object.entries(PHASE_META).map(([key, meta]) => (
            <span key={key} className="row-center" style={{ gap: 5, fontSize: '0.73rem' }}>
              <span className="phase-dot" style={{ background: meta.color, width: 9, height: 9 }} />
              <span className="muted-note">{meta.label}</span>
            </span>
          ))}
        </div>

        {/* Month Header */}
        <div className="row-between">
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '7px 11px' }}
            onClick={handlePrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontWeight: 700, fontSize: '0.98rem' }}>{monthTitle}</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '7px 11px' }}
            onClick={handleNextMonth}
            aria-label="Next month"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {viewMode === 'monthly' ? (
          <div className="calendar-weekdays">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
        ) : null}

        <div className="calendar-grid">
          {displayedCells.map((cellDate, idx) => {
            if (!cellDate) return <div key={`empty-${idx}`} />;
            const phase = getPhaseForDate(cellDate, cycleLogs, summary, predictionsEnabled);
            const entry = cycleLogs[cellDate];
            const dayNum = Number(cellDate.split('-')[2]);
            const isSelected = cellDate === selectedDate;
            const isToday = cellDate === todayKey;

            return (
              <button
                key={cellDate}
                type="button"
                className={`calendar-cell ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
                style={
                  phase
                    ? {
                        background:
                          phase === 'menstrual'
                            ? 'rgba(154, 134, 184, 0.22)'
                            : phase === 'follicular'
                              ? 'rgba(214, 189, 145, 0.16)'
                              : phase === 'ovulatory'
                                ? 'rgba(92, 158, 173, 0.20)'
                                : 'rgba(201, 127, 142, 0.18)',
                      }
                    : undefined
                }
                onClick={() => selectDate(cellDate)}
                aria-label={`Select ${cellDate}`}
              >
                <span>{dayNum}</span>
                <div className="row-center" style={{ gap: 2 }}>
                  {phase ? (
                    <span className="phase-dot" style={{ background: PHASE_META[phase].color }} />
                  ) : null}
                  {entry?.spotting ? (
                    <span className="phase-dot" style={{ background: 'var(--primary)' }} title="Spotting" />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </IOSGlassCard>

      {/* Date Entry Editor */}
      <form className="glass-card stack-md" onSubmit={handleSaveEntry}>
        <div className="row-between">
          <div>
            <h2 className="section-title">Log for {selectedDate}</h2>
            <p className="muted-note">Record period start/end, flow intensity, or spotting</p>
          </div>
          {cycleLogs[selectedDate] ? (
            <button
              type="button"
              className="btn-danger-soft"
              style={{ padding: '6px 11px', fontSize: '0.74rem' }}
              onClick={() => {
                onDeleteDayLog(selectedDate);
                selectDate(selectedDate);
              }}
            >
              <Trash2 size={13} /> Delete
            </button>
          ) : null}
        </div>

        <div className="quick-actions-row">
          <button
            type="button"
            className={draftStart ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setDraftStart((p) => !p)}
          >
            {draftStart ? 'Period Start ✓' : 'Mark Period Start'}
          </button>
          <button
            type="button"
            className={draftEnd ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setDraftEnd((p) => !p)}
          >
            {draftEnd ? 'Period End ✓' : 'Mark Period End'}
          </button>
        </div>

        <div className="stack-sm">
          <span className="muted-note" style={{ fontWeight: 600 }}>
            <Droplet size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Menstrual Flow
          </span>
          <IOSSegmentedControl
            ariaLabel="Menstrual flow"
            value={draftFlow}
            onChange={setDraftFlow}
            options={[
              { value: 'none', label: 'None' },
              { value: 'light', label: 'Light' },
              { value: 'medium', label: 'Medium' },
              { value: 'heavy', label: 'Heavy' },
            ]}
          />
        </div>

        <div className="history-item">
          <span>Spotting recorded</span>
          <IOSSwitch checked={draftSpotting} label="Spotting recorded" onChange={setDraftSpotting} />
        </div>

        <textarea
          className="input-glass"
          rows={2}
          placeholder="Optional notes for this date..."
          value={draftNotes}
          onChange={(e) => setDraftNotes(e.target.value)}
        />

        <button type="submit" className="btn-primary">
          Save Date Entry
        </button>
      </form>

      {/* Cycle Summary & Prediction Controls */}
      <IOSGlassCard className="stack-md">
        <div className="row-between">
          <div>
            <h2 className="section-title">Cycle Summary &amp; Estimates</h2>
            <p className="muted-note">Calculated strictly from your recorded dates</p>
          </div>
          <div className="row-center" style={{ gap: 8 }}>
            <span className="muted-note">Estimates</span>
            <IOSSwitch
              checked={predictionsEnabled}
              label="Toggle cycle estimates"
              onChange={onTogglePredictions}
            />
          </div>
        </div>

        <div className="quick-actions-row">
          <div className="stat-tile">
            <span className="stat-label">Last Recorded Period</span>
            <span className="stat-value" style={{ fontSize: '0.96rem' }}>
              {summary.lastPeriod ? summary.lastPeriod.startDate : 'No data yet'}
            </span>
            <span className="muted-note">
              {summary.lastPeriod ? `${summary.lastPeriod.durationDays} day(s)` : 'Log a period start'}
            </span>
          </div>

          <div className="stat-tile">
            <span className="stat-label">Average Cycle Length</span>
            <span className="stat-value" style={{ fontSize: '0.96rem' }}>
              {summary.averageCycleLength ? `${summary.averageCycleLength} days` : 'Insufficient data'}
            </span>
            <span className="muted-note">
              {summary.isIrregular ? 'Irregular pattern noted' : `Confidence: ${summary.confidence}`}
            </span>
          </div>
        </div>

        {summary.cycleLengths.length > 0 ? (
          <div className="stack-sm">
            <div className="history-item">
              <span>Previous cycle lengths</span>
              <strong>{summary.cycleLengths.map((l) => `${l}d`).join(' • ')}</strong>
            </div>
            <div
              className="chart-bars"
              style={{
                gridTemplateColumns: `repeat(${summary.cycleLengths.length}, 1fr)`,
                height: 92,
              }}
              role="img"
              aria-label="Recorded cycle length history chart"
            >
              {summary.cycleLengths.map((len, idx) => (
                <div key={`cycle-len-${idx}`} className="chart-bar-col">
                  <div className="chart-bar-track" style={{ height: 64 }} title={`Cycle ${idx + 1}: ${len} days`}>
                    <div
                      className="chart-bar-fill"
                      style={{ height: `${Math.min(100, Math.round((len / 60) * 100))}%` }}
                    />
                  </div>
                  <span className="chart-day-label">{len}d</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {predictionsEnabled && summary.estimatedNextPeriodStart ? (
          <div className="stack-sm">
            <div className="history-item">
              <span>Estimated next period (approx.)</span>
              <strong>{summary.estimatedNextPeriodStart}</strong>
            </div>
            <div className="history-item">
              <span>Estimated ovulatory window (approx.)</span>
              <strong>
                {summary.estimatedOvulationStart} to {summary.estimatedOvulationEnd}
              </strong>
            </div>
          </div>
        ) : null}

        <div
          className="history-item"
          style={{ alignItems: 'flex-start', background: 'var(--champagne-soft)' }}
        >
          <Info size={16} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
          <p className="muted-note" style={{ color: 'var(--text-primary)' }}>
            {summary.limitationNote}
          </p>
        </div>
      </IOSGlassCard>
    </div>
  );
}
