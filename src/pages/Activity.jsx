import { useState } from 'react';
import { Flame, Sparkles, CalendarDays } from 'lucide-react';
import StepTracker from '../components/StepTracker';
import WaterTracker from '../components/WaterTracker';
import { getLastNDays, formatTimeShort } from '../utils/dateKey';

export default function Activity({
  profile,
  todayKey,
  todayStepsEntries,
  todayWaterEntries,
  todayYogaSessions,
  allStepsByDay,
  allWaterByDay,
  allYogaByDay,
  completedMeals,
  reminders,
  onAddSteps,
  onResetStepsToday,
  onUpdateStepGoal,
  accelerometerStatus,
  stepSourceMode,
  nativePermissionDenied,
  onRequestAccelerometer,
  isStepListening,
  onStartStepCounter,
  onStopStepCounter,
  stepDebugData,
  debugStepPanel,
  onToggleStepDebug,
  getStepDebugLog,
  onAddWater,
  onEditWaterEntry,
  onRemoveWaterEntry,
  onResetWaterToday,
  onToggleWaterReminder,
}) {
  const [range, setRange] = useState('weekly');

  const todaySteps = todayStepsEntries.reduce((s, e) => s + Number(e.steps || 0), 0);
  const hasActivity = todaySteps > 0 || todayYogaSessions.length > 0;
  const estimatedWalkCalories = todaySteps > 0 ? Math.round(todaySteps * 0.04) : 0;
  const estimatedYogaCalories = todayYogaSessions.length * 18;
  const totalEstimatedCalories = estimatedWalkCalories + estimatedYogaCalories;

  const daysList = getLastNDays(range === 'weekly' ? 7 : 30);
  const periodStats = daysList.map((d) => {
    const steps = (allStepsByDay[d.key] || []).reduce((a, x) => a + Number(x.steps || 0), 0);
    const water = (allWaterByDay[d.key] || []).reduce((a, x) => a + Number(x.amount || 0), 0);
    const yoga = (allYogaByDay[d.key] || []).length;
    const score = Math.round(
      (Math.min(1, steps / Math.max(1, profile.stepGoal)) * 0.4 +
        Math.min(1, water / Math.max(1, profile.waterGoalMl)) * 0.4 +
        (yoga > 0 ? 0.2 : 0)) *
        100
    );
    return { ...d, steps, water, yoga, score };
  });

  const totalYogaInPeriod = periodStats.reduce((a, d) => a + d.yoga, 0);
  const totalStepsInPeriod = periodStats.reduce((a, d) => a + d.steps, 0);
  const avgWaterInPeriod = Math.round(
    periodStats.reduce((a, d) => a + d.water, 0) / Math.max(1, periodStats.length)
  );
  const totalMealsChecked = Object.values(completedMeals || {}).reduce(
    (sum, dayObj) => sum + Object.values(dayObj || {}).filter(Boolean).length,
    0
  );

  return (
    <div className="stack-lg fade-in-up">
      <section className="glass-card stack-sm">
        <span className="pill-badge" style={{ alignSelf: 'flex-start' }}>
          Activity &amp; Progress
        </span>
        <h1 className="display-title">Daily Trackers</h1>
        <p className="subtitle">
          Track steps, hydration, yoga sessions, and review your habit consistency.
        </p>
      </section>

      <StepTracker
        goalSteps={profile.stepGoal}
        entries={todayStepsEntries}
        onAddSteps={onAddSteps}
        onResetStepsToday={onResetStepsToday}
        onUpdateStepGoal={onUpdateStepGoal}
        accelerometerStatus={accelerometerStatus}
        stepSourceMode={stepSourceMode}
        nativePermissionDenied={nativePermissionDenied}
        onRequestAccelerometer={onRequestAccelerometer}
        isStepListening={isStepListening}
        onStartStepCounter={onStartStepCounter}
        onStopStepCounter={onStopStepCounter}
        stepDebugData={stepDebugData}
        debugStepPanel={debugStepPanel}
        onToggleStepDebug={onToggleStepDebug}
        getStepDebugLog={getStepDebugLog}
      />

      <WaterTracker
        goalMl={profile.waterGoalMl}
        entries={todayWaterEntries}
        onAddWater={onAddWater}
        onEditEntry={onEditWaterEntry}
        onRemoveEntry={onRemoveWaterEntry}
        onResetToday={onResetWaterToday}
        reminderEnabled={Boolean(reminders?.water?.enabled)}
        onToggleReminder={onToggleWaterReminder}
      />

      {/* Calorie & Activity Log */}
      <section className="glass-card stack-md">
        <div className="row-between">
          <div className="row-center">
            <Flame size={19} color="var(--primary)" />
            <h2 className="section-title">Activity &amp; Estimated Calories</h2>
          </div>
          <span className="pill-badge">Estimated Only</span>
        </div>

        {hasActivity ? (
          <div className="quick-actions-row">
            <div className="stat-tile">
              <span className="stat-label">Walking (Est.)</span>
              <span className="stat-value">~{estimatedWalkCalories} kcal</span>
              <span className="muted-note">{todaySteps.toLocaleString()} steps</span>
            </div>
            <div className="stat-tile">
              <span className="stat-label">Yoga (Est.)</span>
              <span className="stat-value">~{estimatedYogaCalories} kcal</span>
              <span className="muted-note">{todayYogaSessions.length} session(s)</span>
            </div>
          </div>
        ) : (
          <p className="subtitle" style={{ fontSize: '0.82rem' }}>
            No walking or yoga activity logged yet today. Estimated calories appear only when
            sufficient activity data is recorded.
          </p>
        )}

        {hasActivity ? (
          <div className="history-item">
            <span>Total Estimated Active Burn Today</span>
            <strong>~{totalEstimatedCalories} kcal</strong>
          </div>
        ) : null}

        {todayYogaSessions.length > 0 ? (
          <div className="stack-sm">
            <span className="muted-note">Yoga sessions completed today ({todayKey}):</span>
            {todayYogaSessions.map((sess) => (
              <div key={sess.id} className="history-item">
                <div className="row-center">
                  <Sparkles size={14} color="var(--primary)" />
                  <span>{sess.poseName}</span>
                </div>
                <span className="muted-note">{formatTimeShort(sess.timestamp)}</span>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Weekly & Monthly Progress Dashboard */}
      <section className="glass-card stack-md">
        <div className="row-between">
          <div className="row-center">
            <CalendarDays size={18} color="var(--primary)" />
            <h2 className="section-title">Progress Dashboard</h2>
          </div>
          <div className="row-center" style={{ gap: 6 }}>
            <button
              type="button"
              className={`filter-chip ${range === 'weekly' ? 'active' : ''}`}
              onClick={() => setRange('weekly')}
            >
              7 Days
            </button>
            <button
              type="button"
              className={`filter-chip ${range === 'monthly' ? 'active' : ''}`}
              onClick={() => setRange('monthly')}
            >
              30 Days
            </button>
          </div>
        </div>

        <div className="quick-actions-row">
          <div className="stat-tile">
            <span className="stat-label">Yoga Sessions</span>
            <span className="stat-value">{totalYogaInPeriod}</span>
            <span className="muted-note">Last {range === 'weekly' ? '7' : '30'} days</span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Meals Completed</span>
            <span className="stat-value">{totalMealsChecked}</span>
            <span className="muted-note">Across 30-day plan</span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Avg Daily Water</span>
            <span className="stat-value">{avgWaterInPeriod} ml</span>
            <span className="muted-note">Goal: {profile.waterGoalMl} ml</span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Total Steps</span>
            <span className="stat-value">{totalStepsInPeriod.toLocaleString()}</span>
            <span className="muted-note">Logged &amp; manual</span>
          </div>
        </div>

        <div className="chart-bars" style={{ gridTemplateColumns: `repeat(${range === 'weekly' ? 7 : 15}, 1fr)` }}>
          {(range === 'weekly' ? periodStats : periodStats.slice(-15)).map((d) => (
            <div key={d.key} className="chart-bar-col">
              <div className="chart-bar-track" title={`${d.dateLabel}: ${d.score}% habit score`}>
                <div className="chart-bar-fill" style={{ height: `${Math.max(8, d.score)}%` }} />
              </div>
              {range === 'weekly' ? (
                <span className="chart-day-label">{d.shortLabel}</span>
              ) : null}
            </div>
          ))}
        </div>

        <p className="muted-note">
          Note: Habit consistency scores and activity summaries reflect daily self-care routines and
          do not represent hormonal improvement or PCOS recovery.
        </p>
      </section>
    </div>
  );
}
