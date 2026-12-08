import { useState } from 'react';
import { Droplets, Plus, Trash2, RotateCcw, Bell, Pencil, Check, X } from 'lucide-react';
import { CircularProgress } from './ProgressCard';
import { formatTimeShort } from '../utils/dateKey';

export default function WaterTracker({
  goalMl,
  entries,
  onAddWater,
  onEditEntry,
  onRemoveEntry,
  onResetToday,
  reminderEnabled,
  onToggleReminder,
}) {
  const [customMl, setCustomMl] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editAmount, setEditAmount] = useState('');

  const totalMl = entries.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const pct = Math.min(100, Math.round((totalMl / Math.max(1, goalMl)) * 100));

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    const parsed = Number(customMl);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 3000) return;
    onAddWater(Math.round(parsed));
    setCustomMl('');
  };

  const handleSaveEdit = (id) => {
    const parsed = Number(editAmount);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 3000) return;
    onEditEntry?.(id, Math.round(parsed));
    setEditingId(null);
  };

  return (
    <div className="glass-card stack-md">
      <div className="row-between">
        <div className="row-center">
          <Droplets size={19} color="var(--section-hydration)" />
          <h3 className="section-title">Water Intake Tracker</h3>
        </div>
        <button
          type="button"
          className="btn-ghost"
          onClick={onToggleReminder}
          title="Toggle hydration reminder"
        >
          <Bell size={14} /> {reminderEnabled ? 'Reminder On' : 'Reminder Off'}
        </button>
      </div>

      <div className="row-between" style={{ gap: 16 }}>
        <CircularProgress
          value={totalMl}
          max={goalMl}
          size={92}
          strokeWidth={8}
          label={`${pct}%`}
          sublabel={`${totalMl} ml`}
          accentStart="var(--section-hydration)"
          accentEnd="var(--champagne)"
        />

        <div style={{ flex: 1 }} className="stack-sm">
          <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
            {totalMl} / {goalMl} ml
          </div>
          <p className="subtitle" style={{ fontSize: '0.78rem' }}>
            {totalMl >= goalMl
              ? 'Daily hydration goal reached!'
              : `${Math.max(0, goalMl - totalMl)} ml remaining today.`}
          </p>
          <div className="row-center" style={{ flexWrap: 'wrap', gap: 6 }}>
            {[150, 250, 500].map((amt) => (
              <button
                key={amt}
                type="button"
                className="btn-secondary"
                style={{ padding: '6px 11px', fontSize: '0.76rem' }}
                onClick={() => onAddWater(amt)}
              >
                <Plus size={12} /> {amt}ml
              </button>
            ))}
          </div>
        </div>
      </div>

      <form onSubmit={handleCustomSubmit} className="row-center" style={{ gap: 8 }}>
        <input
          type="number"
          min="10"
          max="3000"
          step="10"
          className="input-glass"
          placeholder="Custom amount (ml)"
          value={customMl}
          onChange={(e) => setCustomMl(e.target.value)}
          aria-label="Custom water quantity in milliliters"
        />
        <button type="submit" className="btn-primary" style={{ whiteSpace: 'nowrap' }}>
          Add
        </button>
      </form>

      <div className="row-between">
        <span className="muted-note">Today&apos;s entries ({entries.length})</span>
        {confirmReset ? (
          <div className="row-center" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn-danger-soft"
              style={{ padding: '5px 10px', fontSize: '0.72rem' }}
              onClick={() => {
                onResetToday();
                setConfirmReset(false);
              }}
            >
              Confirm Reset
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '5px 10px', fontSize: '0.72rem' }}
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn-danger-soft"
            style={{
              padding: '5px 11px',
              fontSize: '0.74rem',
              opacity: entries.length === 0 ? 0.45 : 1,
            }}
            disabled={entries.length === 0}
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw size={13} /> Reset Water
          </button>
        )}
      </div>

      {entries.length > 0 ? (
        <div className="history-list">
          {entries.map((entry) =>
            editingId === entry.id ? (
              <div key={entry.id} className="history-item">
                <input
                  type="number"
                  min="10"
                  max="3000"
                  step="10"
                  className="input-glass"
                  style={{ maxWidth: 130, padding: '6px 10px' }}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  aria-label="Edit water amount"
                />
                <div className="row-center" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => handleSaveEdit(entry.id)}
                    aria-label="Save water entry"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setEditingId(null)}
                    aria-label="Cancel editing water entry"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div key={entry.id} className="history-item">
                <span>
                  <strong>+{entry.amount} ml</strong>{' '}
                  <span className="muted-note">at {formatTimeShort(entry.timestamp)}</span>
                </span>
                <div className="row-center" style={{ gap: 4 }}>
                  {onEditEntry ? (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: '4px 6px' }}
                      onClick={() => {
                        setEditingId(entry.id);
                        setEditAmount(String(entry.amount));
                      }}
                      aria-label={`Edit ${entry.amount} ml entry`}
                    >
                      <Pencil size={13} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ color: 'var(--danger-text)', padding: '4px 6px' }}
                    onClick={() => onRemoveEntry(entry.id)}
                    aria-label={`Remove ${entry.amount} ml entry`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      ) : (
        <p className="muted-note">No water logged yet today. Tap a quick-add button above.</p>
      )}
    </div>
  );
}
