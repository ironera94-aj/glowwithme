import { useMemo } from 'react';
import { Sparkles, CalendarHeart, Stethoscope, Smile, MoonStar } from 'lucide-react';
import { IOSGlassCard } from './IOSPrimitives';
import { computeCycleSummary } from '../utils/cycleCalculations';
import { formatSleepDuration } from '../utils/sleepCalculations';

export default function WellnessInsightsCard({
  cycleLogs,
  cycleSettings,
  symptomsByDay,
  moodsByDay,
  sleepLogs,
  onNavigate,
}) {
  const insights = useMemo(() => {
    const cycleSummary = computeCycleSummary(
      cycleLogs,
      cycleSettings?.predictionsEnabled !== false
    );

    const allSymptoms = Object.values(symptomsByDay || {}).flat();
    const symptomCounts = {};
    allSymptoms.forEach((s) => {
      symptomCounts[s.name] = (symptomCounts[s.name] || 0) + 1;
    });
    const topSymptom = Object.entries(symptomCounts).sort((a, b) => b[1] - a[1])[0] || null;

    const allMoods = Object.values(moodsByDay || {}).flat();
    const moodCounts = {};
    allMoods.forEach((m) => {
      moodCounts[m.mood] = (moodCounts[m.mood] || 0) + 1;
    });
    const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0] || null;

    const avgSleepMins =
      sleepLogs.length > 0
        ? Math.round(
            sleepLogs.reduce((sum, l) => sum + Number(l.durationMinutes || 0), 0) /
              sleepLogs.length
          )
        : null;

    return {
      cycleSummary,
      totalSymptoms: allSymptoms.length,
      topSymptom,
      totalMoods: allMoods.length,
      topMood,
      avgSleepMins,
      totalSleepLogs: sleepLogs.length,
    };
  }, [cycleLogs, cycleSettings, symptomsByDay, moodsByDay, sleepLogs]);

  return (
    <IOSGlassCard className="stack-md">
      <div className="row-between">
        <div className="row-center">
          <Sparkles size={18} color="var(--section-achievement)" />
          <h2 className="section-title">Integrated Wellness Insights</h2>
        </div>
        <span className="pill-badge">Recorded Data</span>
      </div>

      <div className="quick-actions-row">
        <button
          type="button"
          className="stat-tile"
          style={{ textAlign: 'left' }}
          onClick={() => onNavigate('cycle')}
        >
          <span className="stat-label">
            <CalendarHeart size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Cycle History
          </span>
          <span className="stat-value" style={{ fontSize: '0.95rem' }}>
            {insights.cycleSummary.averageCycleLength
              ? `${insights.cycleSummary.averageCycleLength}d avg`
              : insights.cycleSummary.lastPeriod
                ? '1 period logged'
                : 'No logs yet'}
          </span>
          <span className="muted-note">
            {insights.cycleSummary.periods.length} period(s) recorded
          </span>
        </button>

        <button
          type="button"
          className="stat-tile"
          style={{ textAlign: 'left' }}
          onClick={() => onNavigate('symptoms')}
        >
          <span className="stat-label">
            <Stethoscope size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Top Symptom
          </span>
          <span className="stat-value" style={{ fontSize: '0.95rem' }}>
            {insights.topSymptom ? insights.topSymptom[0] : 'No logs yet'}
          </span>
          <span className="muted-note">{insights.totalSymptoms} total entries</span>
        </button>

        <button
          type="button"
          className="stat-tile"
          style={{ textAlign: 'left' }}
          onClick={() => onNavigate('mood')}
        >
          <span className="stat-label">
            <Smile size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Frequent Mood
          </span>
          <span className="stat-value" style={{ fontSize: '0.95rem' }}>
            {insights.topMood ? insights.topMood[0] : 'No logs yet'}
          </span>
          <span className="muted-note">{insights.totalMoods} check-in(s)</span>
        </button>

        <button
          type="button"
          className="stat-tile"
          style={{ textAlign: 'left' }}
          onClick={() => onNavigate('sleep')}
        >
          <span className="stat-label">
            <MoonStar size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Sleep Average
          </span>
          <span className="stat-value" style={{ fontSize: '0.95rem' }}>
            {insights.avgSleepMins !== null
              ? formatSleepDuration(insights.avgSleepMins)
              : 'No logs yet'}
          </span>
          <span className="muted-note">{insights.totalSleepLogs} session(s)</span>
        </button>
      </div>

      <p className="muted-note">
        Patterns across your cycle, symptoms, mood, and sleep reflect your personal entries only.
        Co-occurring trends do not prove causation, detect hormonal imbalance, or diagnose medical
        conditions.
      </p>
    </IOSGlassCard>
  );
}
