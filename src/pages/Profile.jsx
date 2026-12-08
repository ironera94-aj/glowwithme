import { useState } from 'react';
import { Bell, ShieldCheck, Trash2, Check, LogOut, Sun, Moon, Monitor, Download, Clock } from 'lucide-react';
import { IOSSegmentedControl, IOSSwitch } from '../components/IOSPrimitives';
import AppLockSettings from '../components/AppLockSettings';
import {
  getNotificationPermission,
  requestNotificationPermission,
} from '../utils/notifications';

export default function Profile({
  profile,
  onUpdateProfile,
  theme,
  onChangeTheme,
  reminders,
  onUpdateReminder,
  onSnoozeReminder,
  onTestReminder,
  onLocalLogout,
  onExportData,
  onResetAllData,
  onAppLockChanged,
}) {
  const [permStatus, setPermStatus] = useState(getNotificationPermission);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleRequestNotifications = async () => {
    const result = await requestNotificationPermission();
    setPermStatus(result);
  };

  return (
    <div className="stack-lg fade-in-up">
      <section className="glass-card stack-sm">
        <span className="pill-badge" style={{ alignSelf: 'flex-start' }}>
          Profile &amp; Preferences
        </span>
        <h1 className="display-title">Your Wellness Space</h1>
        <p className="subtitle">
          Personalize your daily goals, reminders, and theme. Sensitive health details are never
          required to use any feature.
        </p>
      </section>

      {/* Personal Info & Goals */}
      <section className="glass-card stack-md">
        <h2 className="section-title">Personal &amp; Daily Goals</h2>

        <div className="stack-sm">
          <label className="muted-note" htmlFor="profile-name">
            Display Name (optional)
          </label>
          <input
            id="profile-name"
            type="text"
            className="input-glass"
            placeholder="Your name"
            maxLength={40}
            autoComplete="off"
            value={profile.name}
            onChange={(e) => onUpdateProfile({ name: e.target.value })}
          />
        </div>

        <div className="quick-actions-row">
          <div className="stack-sm">
            <label className="muted-note" htmlFor="profile-age">
              Age (optional)
            </label>
            <input
              id="profile-age"
              type="number"
              min="13"
              max="110"
              className="input-glass"
              placeholder="Optional"
              value={profile.age}
              onChange={(e) => onUpdateProfile({ age: e.target.value })}
            />
          </div>

          <div className="stack-sm">
            <label className="muted-note" htmlFor="profile-focus">
              Wellness Focus (optional)
            </label>
            <select
              id="profile-focus"
              className="input-glass"
              value={profile.focus}
              onChange={(e) => onUpdateProfile({ focus: e.target.value })}
            >
              <option value="Balanced Routine">Balanced Routine</option>
              <option value="Gentle Movement">Gentle Movement</option>
              <option value="Mindful Nutrition">Mindful Nutrition</option>
              <option value="Hydration & Rest">Hydration &amp; Rest</option>
            </select>
          </div>
        </div>

        <div className="quick-actions-row">
          <div className="stack-sm">
            <label className="muted-note" htmlFor="profile-height">
              Height (cm, optional)
            </label>
            <input
              id="profile-height"
              type="number"
              min="80"
              max="250"
              className="input-glass"
              placeholder="e.g. 162"
              value={profile.heightCm || ''}
              onChange={(e) => onUpdateProfile({ heightCm: e.target.value })}
            />
          </div>

          <div className="stack-sm">
            <label className="muted-note" htmlFor="profile-weight">
              Weight (kg, optional)
            </label>
            <input
              id="profile-weight"
              type="number"
              min="25"
              max="250"
              step="0.1"
              className="input-glass"
              placeholder="e.g. 60"
              value={profile.weightKg || ''}
              onChange={(e) => onUpdateProfile({ weightKg: e.target.value })}
            />
          </div>
        </div>

        <div className="quick-actions-row">
          <div className="stack-sm">
            <label className="muted-note" htmlFor="step-goal">
              Daily Step Goal
            </label>
            <input
              id="step-goal"
              type="number"
              min="500"
              max="50000"
              step="500"
              className="input-glass"
              value={profile.stepGoal}
              onChange={(e) =>
                onUpdateProfile({ stepGoal: Math.max(500, Number(e.target.value) || 6000) })
              }
            />
          </div>

          <div className="stack-sm">
            <label className="muted-note" htmlFor="water-goal">
              Daily Water Goal (ml)
            </label>
            <input
              id="water-goal"
              type="number"
              min="500"
              max="6000"
              step="100"
              className="input-glass"
              value={profile.waterGoalMl}
              onChange={(e) =>
                onUpdateProfile({ waterGoalMl: Math.max(500, Number(e.target.value) || 2200) })
              }
            />
          </div>
        </div>
      </section>

      {/* Appearance (Light / Dark / System Theme Selector) */}
      <section className="glass-card stack-md">
        <div className="row-between">
          <div>
            <h2 className="section-title">Appearance</h2>
            <p className="muted-note">Peach Champagne Light &amp; Midnight Champagne Dark</p>
          </div>
          <span className="pill-badge" style={{ textTransform: 'capitalize' }}>
            {theme}
          </span>
        </div>

        <IOSSegmentedControl
          ariaLabel="Theme appearance"
          value={theme}
          onChange={onChangeTheme}
          options={[
            { value: 'light', label: 'Light', icon: <Sun size={13} /> },
            { value: 'dark', label: 'Dark', icon: <Moon size={13} /> },
            { value: 'system', label: 'System', icon: <Monitor size={13} /> },
          ]}
        />
      </section>

      {/* Configurable Reminders */}
      <section className="glass-card stack-md">
        <div className="row-between">
          <div className="row-center">
            <Bell size={18} color="var(--primary)" />
            <h2 className="section-title">Reminders &amp; Notifications</h2>
          </div>
          <button type="button" className="btn-ghost" onClick={onTestReminder}>
            Test Alert
          </button>
        </div>

        <div className="history-item">
          <span style={{ fontSize: '0.78rem' }}>
            Browser notifications: <strong>{permStatus}</strong>
          </span>
          {permStatus !== 'granted' && permStatus !== 'unsupported' ? (
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '6px 11px', fontSize: '0.75rem' }}
              onClick={handleRequestNotifications}
            >
              Enable Browser Alerts
            </button>
          ) : (
            <span className="pill-badge" style={{ fontSize: '0.68rem' }}>
              <Check size={12} /> In-app fallback active
            </span>
          )}
        </div>

        <div className="stack-sm">
          {Object.entries(reminders).map(([key, cfg]) => (
            <div key={key} className="history-item">
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{cfg.label}</div>
                <input
                  type="time"
                  value={cfg.time}
                  onChange={(e) => onUpdateReminder(key, { time: e.target.value })}
                  aria-label={`${cfg.label} reminder time`}
                  style={{
                    marginTop: 4,
                    background: 'transparent',
                    border: 'none',
                    fontSize: '0.76rem',
                    color: 'var(--text-secondary)',
                  }}
                />
              </div>

              <div className="row-center" style={{ gap: 8 }}>
                {cfg.enabled && onSnoozeReminder ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: '0.72rem', padding: '4px 8px' }}
                    onClick={() => onSnoozeReminder(key)}
                    title="Snooze 15 minutes"
                  >
                    <Clock size={12} /> Snooze 15m
                  </button>
                ) : null}
                <IOSSwitch
                  checked={Boolean(cfg.enabled)}
                  label={`Toggle ${cfg.label}`}
                  onChange={(next) => onUpdateReminder(key, { enabled: next })}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="muted-note">
          Lock-screen browser notifications use neutral check-in text and never display sensitive cycle
          or symptom details by default.
        </p>
      </section>

      <AppLockSettings onChanged={onAppLockChanged} />

      {/* Privacy & Data Reset */}
      <section className="glass-card stack-md">
        <div className="row-center">
          <ShieldCheck size={18} color="var(--accent-mint)" />
          <h2 className="section-title">Privacy &amp; Local Data</h2>
        </div>
        <p className="subtitle" style={{ fontSize: '0.8rem' }}>
          All your meal progress, step logs, hydration entries, yoga completions, and settings are
          stored locally on your device using browser LocalStorage. Nothing is uploaded to external
          servers.
        </p>

        {confirmReset ? (
          <div className="row-center" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn-danger-soft"
              onClick={() => {
                onResetAllData();
                setConfirmReset(false);
              }}
            >
              <Trash2 size={14} /> Confirm Reset All Data
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="row-center" style={{ flexWrap: 'wrap', gap: 10 }}>
            {onExportData ? (
              <button
                type="button"
                className="btn-secondary"
                onClick={onExportData}
              >
                <Download size={14} /> Export Data (JSON)
              </button>
            ) : null}
            <button
              type="button"
              className="btn-secondary"
              onClick={onLocalLogout}
            >
              <LogOut size={14} /> Open Local Login
            </button>
            <button
              type="button"
              className="btn-danger-soft"
              onClick={() => setConfirmReset(true)}
            >
              <Trash2 size={14} /> Reset Local Data
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
