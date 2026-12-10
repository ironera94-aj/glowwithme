import { useState, useEffect } from 'react';
import {
  Footprints,
  Smartphone,
  Target,
  RotateCcw,
  Bug,
  Pause,
  Play,
  Copy,
  Settings,
  Edit3,
} from 'lucide-react';
import { CircularProgress } from './ProgressCard';
import { formatTimeShort } from '../utils/dateKey';
import { STEP_DETECTOR_CONFIG } from '../hooks/useStepCounter';

const DEFAULT_STEP_GOAL = 6000;

export default function StepTracker({
  goalSteps,
  entries,
  onAddSteps,
  onResetStepsToday,
  onUpdateStepGoal,
  accelerometerStatus = 'active',
  stepSourceMode = 'web',
  nativePermissionDenied = false,
  onRequestAccelerometer,
  isStepListening = true,
  onStartStepCounter,
  onStopStepCounter,
  stepDebugData,
  debugStepPanel = false,
  onToggleStepDebug,
  getStepDebugLog,
}) {
  const [goalInput, setGoalInput] = useState(String(goalSteps || DEFAULT_STEP_GOAL));
  const [manualSteps, setManualSteps] = useState('');
  const [targetNotice, setTargetNotice] = useState('');
  const [copiedLog, setCopiedLog] = useState(false);

  useEffect(() => {
    setGoalInput(String(goalSteps || DEFAULT_STEP_GOAL));
  }, [goalSteps]);

  const totalSteps = entries.reduce((sum, item) => sum + Number(item.steps || 0), 0);
  const pct = Math.min(100, Math.round((totalSteps / Math.max(1, goalSteps)) * 100));
  const latestEntry = entries[0] || null;

  const handleSetGoal = (e) => {
    e.preventDefault();
    const parsed = Number(goalInput);
    if (!Number.isFinite(parsed) || parsed < 500 || parsed > 50000) {
      setTargetNotice('Please enter a daily target between 500 and 50,000 steps.');
      return;
    }
    const next = Math.round(parsed);
    onUpdateStepGoal?.(next);
    setGoalInput(String(next));
    setTargetNotice(`Daily step target updated to ${next.toLocaleString()} steps.`);
  };

  const handleResetGoal = () => {
    onUpdateStepGoal?.(DEFAULT_STEP_GOAL);
    setGoalInput(String(DEFAULT_STEP_GOAL));
    setTargetNotice(`Daily step target reset to ${DEFAULT_STEP_GOAL.toLocaleString()} steps.`);
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const parsed = Number(manualSteps);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100000) return;
    onAddSteps?.(Math.round(parsed), 'manual');
    setManualSteps('');
  };

  const activeSourceLabel =
    stepSourceMode === 'native' ? 'Phone step counter' : 'Motion sensor';

  const statusLabel =
    accelerometerStatus === 'active'
      ? isStepListening
        ? activeSourceLabel
        : `${activeSourceLabel} (Paused)`
      : accelerometerStatus === 'prompt'
        ? 'Permission Needed'
        : accelerometerStatus === 'denied'
          ? 'Permission Denied'
          : activeSourceLabel;

  return (
    <div className="glass-card stack-md">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="row-center">
          <Footprints size={19} color="var(--section-activity)" />
          <h3 className="section-title">Daily Step Tracker</h3>
        </div>
        <div className="row-center" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="pill-badge" style={{ fontSize: '0.72rem' }}>
            <Smartphone size={12} style={{ marginRight: 4 }} />
            {statusLabel}
          </span>

          {accelerometerStatus === 'active' && onStartStepCounter && onStopStepCounter ? (
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '5px 8px', fontSize: '0.72rem' }}
              onClick={isStepListening ? onStopStepCounter : onStartStepCounter}
              aria-label={isStepListening ? 'Pause step counting' : 'Resume step counting'}
            >
              {isStepListening ? <Pause size={12} /> : <Play size={12} />}
              {isStepListening ? 'Pause' : 'Resume'}
            </button>
          ) : null}

          {onToggleStepDebug ? (
            <button
              type="button"
              className={`filter-chip ${debugStepPanel ? 'active' : ''}`}
              style={{ padding: '4px 9px', fontSize: '0.71rem' }}
              onClick={onToggleStepDebug}
            >
              <Bug size={12} style={{ marginRight: 4 }} />
              {debugStepPanel ? 'Hide Debug' : 'Debug'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Clear Permission Explanation Screen (Android 10+ ACTIVITY_RECOGNITION / iOS Motion) */}
      {accelerometerStatus === 'prompt' && onRequestAccelerometer ? (
        <div
          className="stack-sm"
          style={{
            padding: 12,
            borderRadius: 14,
            background: 'var(--champagne-soft)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
            Allow Physical Activity / Step Counter
          </div>
          <p className="muted-note" style={{ fontSize: '0.76rem' }}>
            GlowWithMe uses your phone&apos;s built-in step counter sensor so your walking steps are
            counted accurately in your hand or pocket with minimal battery usage.
          </p>
          <button
            type="button"
            className="btn-primary"
            style={{ alignSelf: 'flex-start', padding: '7px 14px', fontSize: '0.78rem' }}
            onClick={onRequestAccelerometer}
          >
            <Smartphone size={14} /> Allow Step Counter
          </button>
        </div>
      ) : null}

      {/* Denied Permission Message + Open Settings Button */}
      {nativePermissionDenied ? (
        <div
          className="stack-sm"
          style={{
            padding: 10,
            borderRadius: 12,
            background: 'rgba(217, 79, 108, 0.1)',
          }}
        >
          <p className="muted-note" style={{ color: 'var(--danger-text)', fontSize: '0.75rem' }}>
            Physical Activity permission was denied. Enable it in Settings to use your Phone step
            counter, or keep using the Motion sensor fallback.
          </p>
          <button
            type="button"
            className="btn-secondary"
            style={{ alignSelf: 'flex-start', padding: '5px 11px', fontSize: '0.74rem' }}
            onClick={() => {
              if (typeof window !== 'undefined' && window.GlowNative?.openAppSettings) {
                window.GlowNative.openAppSettings();
              } else {
                onRequestAccelerometer?.();
              }
            }}
          >
            <Settings size={13} /> Open Settings
          </button>
        </div>
      ) : null}

      {debugStepPanel && stepDebugData ? (
        <div
          className="stack-sm"
          style={{
            padding: 10,
            borderRadius: 12,
            background: 'var(--champagne-soft)',
            fontSize: '0.74rem',
          }}
        >
          <div className="row-between">
            <div style={{ fontWeight: 700 }}>Step Detector Debug (last 30s)</div>
            {getStepDebugLog ? (
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                onClick={() => {
                  const text = getStepDebugLog();
                  navigator.clipboard?.writeText(text).catch(() => {});
                  setCopiedLog(true);
                  window.setTimeout(() => setCopiedLog(false), 1800);
                }}
              >
                <Copy size={11} /> {copiedLog ? 'Copied!' : 'Copy log'}
              </button>
            ) : null}
          </div>
          <div className="row-between">
            <span>Active Source:</span>
            <strong>{activeSourceLabel}</strong>
          </div>
          <div className="row-between">
            <span>Smoothed Vertical Accel:</span>
            <strong>{Number(stepDebugData.accel || 0).toFixed(2)} m/s²</strong>
          </div>
          <div className="row-between">
            <span>Rotation Rate:</span>
            <strong>{Math.round(Number(stepDebugData.rotation || 0))} deg/s</strong>
          </div>
          <div className="row-between">
            <span>Armed State:</span>
            <strong>{stepDebugData.armed ? 'Armed (< 0.8)' : 'Disarmed (wait < 0.8)'}</strong>
          </div>
          <div className="row-between">
            <span>Walking Streak:</span>
            <strong>
              {stepDebugData.streak} / {STEP_DETECTOR_CONFIG.STREAK_REQUIRED}
            </strong>
          </div>
          <div className="row-between">
            <span>Session Steps:</span>
            <strong>{stepDebugData.sessionSteps}</strong>
          </div>
          <div className="muted-note" style={{ fontSize: '0.7rem' }}>
            Status: {stepDebugData.reason}
          </div>
        </div>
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
          <p className="muted-note">
            {totalSteps >= goalSteps
              ? 'Daily step goal completed!'
              : `${Math.max(0, goalSteps - totalSteps).toLocaleString()} steps to go.`}
          </p>
          <p className="muted-note" style={{ fontSize: '0.74rem' }}>
            Source: <strong>{activeSourceLabel}</strong>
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
          {targetNotice ? (
            <p className="muted-note" style={{ color: 'var(--accent-mint)', fontSize: '0.73rem' }}>
              {targetNotice}
            </p>
          ) : null}
        </form>
      ) : null}

      {/* Manual Step Entry */}
      {onAddSteps ? (
        <form onSubmit={handleManualSubmit} className="row-center" style={{ gap: 8 }}>
          <input
            type="number"
            min="1"
            max="100000"
            className="input-glass"
            placeholder="Add steps manually (e.g. 1500)"
            value={manualSteps}
            onChange={(e) => setManualSteps(e.target.value)}
            aria-label="Manual step entry"
          />
          <button type="submit" className="btn-primary" style={{ whiteSpace: 'nowrap' }}>
            <Edit3 size={14} /> Log Steps
          </button>
        </form>
      ) : null}

      {latestEntry ? (
        <div className="history-item">
          <div>
            <strong>{totalSteps.toLocaleString()} steps today</strong>{' '}
            <span className="pill-badge" style={{ fontSize: '0.64rem', padding: '2px 7px' }}>
              {activeSourceLabel}
            </span>
          </div>
          <div className="row-center" style={{ gap: 8 }}>
            <span className="muted-note">{formatTimeShort(latestEntry.timestamp)}</span>
            {onResetStepsToday ? (
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: '2px 7px', fontSize: '0.7rem', color: 'var(--danger-text)' }}
                onClick={onResetStepsToday}
              >
                <RotateCcw size={11} /> Reset Steps
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="muted-note">
          Walk with your phone to start counting steps automatically.
        </p>
      )}
    </div>
  );
}
