import { useState } from 'react';
import { Footprints, Smartphone, Target, RotateCcw } from 'lucide-react';
import { CircularProgress } from './ProgressCard';
import { formatTimeShort } from '../utils/dateKey';

const DEFAULT_STEP_GOAL = 6000;

export default function StepTracker({
  goalSteps,
  entries,
  onUpdateStepGoal,
  accelerometerStatus = 'active',
  onRequestAccelerometer,
}) {
  const [goalInput, setGoalInput] = useState(String(goalSteps || DEFAULT_STEP_GOAL));

  const totalSteps = entries.reduce((sum, item) => sum + Number(item.steps || 0), 0);
  const pct = Math.min(100, Math.round((totalSteps / Math.max(1, goalSteps)) * 100));
  const latestEntry = entries[0] || null;

  const handleSetGoal = (e) => {
    e.preventDefault();
    const parsed = Number(goalInput);
    if (!Number.isFinite(parsed) || parsed < 500 || parsed > 50000) return;
    const next = Math.round(parsed);
    onUpdateStepGoal?.(next);
    setGoalInput(String(next));
  };

  const handleResetGoal = () => {
    onUpdateStepGoal?.(DEFAULT_STEP_GOAL);
    setGoalInput(String(DEFAULT_STEP_GOAL));
  };

  const statusLabel =
    accelerometerStatus === 'active'
      ? 'Accelerometer Active'
      : accelerometerStatus === 'prompt'
        ? 'Permission Needed'
        : accelerometerStatus === 'denied'
          ? 'Permission Denied'
          : 'Phone Accelerometer';

  return (
    <div className="glass-card stack-md">
      <div className="row-between">
        <div className="row-center">
          <Footprints size={19} color="var(--section-activity)" />
          <h3 className="section-title">Daily Step Tracker</h3>
        </div>
        {accelerometerStatus === 'prompt' && onRequestAccelerometer ? (
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 11px', fontSize: '0.75rem' }}
            onClick={onRequestAccelerometer}
          >
            <Smartphone size={13} /> Enable Accelerometer
          </button>
        ) : (
          <span className="pill-badge" style={{ fontSize: '0.72rem' }}>
            <Smartphone size={12} style={{ marginRight: 4 }} />
            {statusLabel}
          </span>
        )}
      </div>

      <div className="row-between" style={{ gap: 16 }}>
        <CircularProgress
          value={totalSteps}
          max={goalSteps}
          size={92}
          strokeWidth={8}
          label={`${pct}%`}
          sublabel={`${totalSteps.toLocaleString()}`}
          accentStart="var(--section-activity)"
          accentEnd="var(--champagne)"
        />

        <div style={{ flex: 1 }} className="stack-sm">
          <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
            {totalSteps.toLocaleString()} / {goalSteps.toLocaleString()} steps
          </div>
          <p className="muted-note">
            {totalSteps >= goalSteps
              ? 'Daily step goal completed!'
              : `${Math.max(0, goalSteps - totalSteps).toLocaleString()} steps to go.`}
          </p>
          <p className="muted-note" style={{ fontSize: '0.74rem' }}>
            {accelerometerStatus === 'unsupported'
              ? 'Open on a mobile device with an accelerometer to count steps automatically.'
              : accelerometerStatus === 'denied'
                ? 'Enable Motion & Orientation Access in your phone browser settings to count steps.'
                : 'Counting every step automatically using your phone accelerometer.'}
          </p>
        </div>
      </div>

      {/* Set or Reset Daily Step Target */}
      {onUpdateStepGoal ? (
        <form onSubmit={handleSetGoal} className="stack-sm">
          <div className="row-between">
            <span className="muted-note" style={{ fontWeight: 600 }}>
              <Target size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              Daily Step Target
            </span>
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '3px 8px', fontSize: '0.73rem' }}
              onClick={handleResetGoal}
            >
              <RotateCcw size={12} /> Reset Target (6,000)
            </button>
          </div>
          <div className="row-center" style={{ gap: 8 }}>
            <input
              type="number"
              min="500"
              max="50000"
              step="500"
              className="input-glass"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              aria-label="Daily step target"
            />
            <button type="submit" className="btn-secondary" style={{ whiteSpace: 'nowrap' }}>
              Set Target
            </button>
          </div>
        </form>
      ) : null}

      {latestEntry ? (
        <div className="history-item">
          <div>
            <strong>{totalSteps.toLocaleString()} steps today</strong>{' '}
            <span className="pill-badge" style={{ fontSize: '0.64rem', padding: '2px 7px' }}>
              Phone Accelerometer
            </span>
          </div>
          <span className="muted-note">{formatTimeShort(latestEntry.timestamp)}</span>
        </div>
      ) : (
        <p className="muted-note">
          Walk with your phone to start counting steps automatically via accelerometer.
        </p>
      )}
    </div>
  );
}
