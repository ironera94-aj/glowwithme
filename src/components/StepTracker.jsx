import { useState, useEffect, useRef } from 'react';
import { Footprints, Smartphone, Edit3, Activity, Square, Target, RotateCcw } from 'lucide-react';
import { CircularProgress } from './ProgressCard';
import { formatTimeShort } from '../utils/dateKey';

const DEFAULT_STEP_GOAL = 6000;

export default function StepTracker({
  goalSteps,
  entries,
  onAddSteps,
  onUpdateStepGoal,
}) {
  const [manualSteps, setManualSteps] = useState('');
  const [goalInput, setGoalInput] = useState(String(goalSteps || DEFAULT_STEP_GOAL));
  const [sensorNote, setSensorNote] = useState('');
  const [isTrackingMotion, setIsTrackingMotion] = useState(false);
  const [liveSteps, setLiveSteps] = useState(0);

  const lastPeakTimeRef = useRef(0);
  const prevMagRef = useRef(0);

  const totalSteps = entries.reduce((sum, item) => sum + Number(item.steps || 0), 0);
  const pct = Math.min(100, Math.round((totalSteps / Math.max(1, goalSteps)) * 100));

  const deviceSteps = entries
    .filter((e) => e.source === 'device')
    .reduce((sum, e) => sum + Number(e.steps || 0), 0);
  const manualTotal = entries
    .filter((e) => e.source !== 'device')
    .reduce((sum, e) => sum + Number(e.steps || 0), 0);

  useEffect(() => {
    if (!isTrackingMotion) return undefined;

    const handleMotion = (event) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;
      const x = Number(acc.x || 0);
      const y = Number(acc.y || 0);
      const z = Number(acc.z || 0);
      const mag = Math.sqrt(x * x + y * y + z * z);
      const delta = Math.abs(mag - prevMagRef.current);
      prevMagRef.current = mag;

      const now = Date.now();
      if (delta > 2.4 && now - lastPeakTimeRef.current > 320) {
        lastPeakTimeRef.current = now;
        setLiveSteps((prev) => prev + 1);
      }
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [isTrackingMotion]);

  const handleStartLiveCounting = async () => {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      setSensorNote(
        'Motion sensors (DeviceMotionEvent) are not supported in this browser. Use manual entry below.'
      );
      return;
    }

    if (typeof window.DeviceMotionEvent.requestPermission === 'function') {
      try {
        const permission = await window.DeviceMotionEvent.requestPermission();
        if (permission !== 'granted') {
          setSensorNote(
            'Motion sensor permission was denied. Enable Motion & Orientation Access in browser settings or use manual entry.'
          );
          return;
        }
      } catch {
        setSensorNote('Could not request motion sensor permission (HTTPS is required on mobile).');
        return;
      }
    }

    setLiveSteps(0);
    lastPeakTimeRef.current = 0;
    prevMagRef.current = 0;
    setIsTrackingMotion(true);
    setSensorNote(
      'Live foreground motion counting active. Keep this screen open while walking (desktop devices without accelerometers will stay at 0).'
    );
  };

  const handleStopAndSaveLive = () => {
    setIsTrackingMotion(false);
    if (liveSteps > 0) {
      onAddSteps(liveSteps, 'device');
      setSensorNote(`Saved ${liveSteps} steps from device motion sensor.`);
    } else {
      setSensorNote('Stopped live counting (0 steps detected).');
    }
    setLiveSteps(0);
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const parsed = Number(manualSteps);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100000) return;
    onAddSteps(Math.round(parsed), 'manual');
    setManualSteps('');
  };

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

  return (
    <div className="glass-card stack-md">
      <div className="row-between">
        <div className="row-center">
          <Footprints size={19} color="var(--section-activity)" />
          <h3 className="section-title">Daily Step Tracker</h3>
        </div>
        {isTrackingMotion ? (
          <button
            type="button"
            className="btn-danger-soft"
            style={{ padding: '6px 11px', fontSize: '0.75rem' }}
            onClick={handleStopAndSaveLive}
          >
            <Square size={12} fill="currentColor" /> Stop ({liveSteps})
          </button>
        ) : (
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 11px', fontSize: '0.75rem' }}
            onClick={handleStartLiveCounting}
          >
            <Smartphone size={13} /> Live Sensor
          </button>
        )}
      </div>

      {isTrackingMotion ? (
        <div
          className="history-item"
          style={{
            borderColor: 'var(--primary)',
            background: 'var(--gradient-primary)',
          }}
        >
          <div className="row-center">
            <Activity size={16} color="var(--primary)" />
            <span>
              Live session: <strong>{liveSteps}</strong> steps detected
            </span>
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '5px 11px', fontSize: '0.74rem' }}
            onClick={handleStopAndSaveLive}
          >
            Save
          </button>
        </div>
      ) : null}

      {sensorNote ? (
        <p className="muted-note" style={{ background: 'var(--surface)', padding: 10, borderRadius: 12 }}>
          {sensorNote}
        </p>
      ) : null}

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
          <div className="row-center" style={{ flexWrap: 'wrap', gap: 6 }}>
            <span className="pill-badge" style={{ fontSize: '0.68rem' }}>
              Device: {deviceSteps.toLocaleString()}
            </span>
            <span className="pill-badge" style={{ fontSize: '0.68rem' }}>
              Manual: {manualTotal.toLocaleString()}
            </span>
          </div>
          <p className="muted-note">
            {totalSteps >= goalSteps
              ? 'Daily step goal completed!'
              : `${Math.max(0, goalSteps - totalSteps).toLocaleString()} steps to go.`}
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

      <form onSubmit={handleManualSubmit} className="row-center" style={{ gap: 8 }}>
        <input
          type="number"
          min="1"
          max="100000"
          className="input-glass"
          placeholder="Add walked steps (e.g. 2500)"
          value={manualSteps}
          onChange={(e) => setManualSteps(e.target.value)}
          aria-label="Manual step entry"
        />
        <button type="submit" className="btn-primary" style={{ whiteSpace: 'nowrap' }}>
          <Edit3 size={14} /> Log Steps
        </button>
      </form>

      {entries.length > 0 ? (
        <div className="stack-sm">
          <span className="muted-note">
            Logged step count is preserved for today ({entries.length} entries)
          </span>
          <div className="history-list">
            {entries.map((entry) => (
              <div key={entry.id} className="history-item">
                <div>
                  <strong>+{Number(entry.steps).toLocaleString()} steps</strong>{' '}
                  <span className="pill-badge" style={{ fontSize: '0.64rem', padding: '2px 7px' }}>
                    {entry.source === 'device' ? 'Device Recorded' : 'Manual Entry'}
                  </span>
                </div>
                <span className="muted-note">{formatTimeShort(entry.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted-note">
          No steps logged yet today. Tap Live Sensor on a mobile device or enter steps manually above.
        </p>
      )}
    </div>
  );
}
