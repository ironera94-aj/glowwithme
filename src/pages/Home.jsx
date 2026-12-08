import {
  Bell,
  Footprints,
  Flame,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Check,
  ArrowRight,
  HeartHandshake,
} from 'lucide-react';
import { CircularProgress } from '../components/ProgressCard';
import { IOSProgressBar } from '../components/IOSPrimitives';
import WellnessInsightsCard from '../components/WellnessInsightsCard';
import {
  LotusMoonIllustration,
  WaterGlassIllustration,
  YogaPoseGlyph,
  MealBowlIllustration,
} from '../components/WellnessIllustrations';
import { YOGA_POSES } from '../data/yogaInstructions';
import { getLastNDays, getISTHourMinute, IST_TIMEZONE } from '../utils/dateKey';

const DAILY_QUOTES = [
  'Gentle consistency nourishes your body more than perfection ever could.',
  'Honor your energy today—every mindful sip, step, and breath counts.',
  'Calm rhythms build lasting balance, one small habit at a time.',
  'Move with kindness, eat with nourishment, and rest without guilt.',
];

export default function Home({
  profile,
  todayKey,
  todaySteps,
  todayWaterMl,
  todayYogaSessions,
  todayMealsCompletedCount,
  completedMeals,
  mealPlan,
  selectedMealDay,
  reminders,
  allWaterByDay,
  allStepsByDay,
  allYogaByDay,
  cycleLogs,
  cycleSettings,
  symptomsByDay,
  moodsByDay,
  sleepLogs,
  onQuickAddWater,
  onResetWaterToday,
  onToggleMeal,
  onNavigate,
  onSelectYogaPose,
}) {
  const dayNumber = Number(String(todayKey).split('-')[2] || 1);
  const recommendedPose = YOGA_POSES[dayNumber % YOGA_POSES.length] || YOGA_POSES[0];
  const dailyQuote = DAILY_QUOTES[dayNumber % DAILY_QUOTES.length];

  const todayFormatted = new Date(`${todayKey}T12:00:00+05:30`).toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const istHour = getISTHourMinute().hour;
  const greeting =
    istHour < 12 ? 'Good morning' : istHour < 17 ? 'Good afternoon' : 'Good evening';

  const displayName = profile.name?.trim() || 'Beautiful';
  const avatarInitial = displayName.charAt(0).toUpperCase();

  // Real habit completion percentage
  const stepRatio = Math.min(1, todaySteps / Math.max(1, profile.stepGoal));
  const waterRatio = Math.min(1, todayWaterMl / Math.max(1, profile.waterGoalMl));
  const yogaRatio = todayYogaSessions.length > 0 ? 1 : 0;
  const mealRatio = Math.min(1, todayMealsCompletedCount / 4);
  const wellnessScore = Math.round(
    (stepRatio * 0.3 + waterRatio * 0.3 + yogaRatio * 0.2 + mealRatio * 0.2) * 100
  );

  // Only show estimated calories when actual activity exists
  const hasActivityToday = todaySteps > 0 || todayYogaSessions.length > 0;
  const estimatedCalories = hasActivityToday
    ? Math.round(todaySteps * 0.04 + todayYogaSessions.length * 18)
    : null;

  const activeRemindersCount = Object.values(reminders || {}).filter((r) => r?.enabled).length;

  const todayMealDayObj =
    mealPlan?.days?.find((d) => d.day === selectedMealDay) || mealPlan?.days?.[0] || null;
  const mealDayKey = todayMealDayObj ? `day-${todayMealDayObj.day}` : `day-${selectedMealDay}`;
  const dayCompletedMap = completedMeals?.[mealDayKey] || {};

  const mealPreviewItems = todayMealDayObj
    ? [
        { key: 'breakfast', data: todayMealDayObj.breakfast },
        { key: 'lunch', data: todayMealDayObj.lunch },
        { key: 'eveningSnack', data: todayMealDayObj.eveningSnack },
        { key: 'dinner', data: todayMealDayObj.dinner },
      ]
    : [];

  const last7Days = getLastNDays(7);
  const weeklySummaries = last7Days.map((d) => {
    const s = (allStepsByDay[d.key] || []).reduce((acc, x) => acc + Number(x.steps || 0), 0);
    const w = (allWaterByDay[d.key] || []).reduce((acc, x) => acc + Number(x.amount || 0), 0);
    const y = (allYogaByDay[d.key] || []).length;
    const pct = Math.round(
      (Math.min(1, s / Math.max(1, profile.stepGoal)) * 0.4 +
        Math.min(1, w / Math.max(1, profile.waterGoalMl)) * 0.4 +
        (y > 0 ? 0.2 : 0)) *
        100
    );
    return { ...d, steps: s, water: w, yoga: y, pct };
  });

  const weeklyYogaCount = weeklySummaries.reduce((sum, d) => sum + d.yoga, 0);

  return (
    <div className="stack-lg fade-in-up">
      {/* 1. HEADER */}
      <header className="home-header">
        <div className="home-avatar-row">
          <button
            type="button"
            className="avatar-ring"
            onClick={() => onNavigate('profile')}
            aria-label="Open profile"
          >
            <span className="avatar-inner">{avatarInitial}</span>
          </button>
          <div style={{ minWidth: 0 }}>
            <div className="muted-note" style={{ fontSize: '0.73rem', fontWeight: 600 }}>
              {todayFormatted} • IST
            </div>
            <h1 className="display-title" style={{ fontSize: '1.52rem' }}>
              {greeting}, {displayName}
            </h1>
            <p className="muted-note" style={{ fontSize: '0.76rem' }}>
              Bloom into balance.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="icon-pill-btn"
          onClick={() => onNavigate('profile')}
          aria-label="Open reminder settings"
        >
          <Bell size={18} color="var(--primary)" />
          {activeRemindersCount > 0 ? <span className="notif-dot" /> : null}
        </button>
      </header>

      {/* 2. HERO WELLNESS CARD */}
      <section className="hero-wellness-card gradient-card">
        <div className="hero-orb-1 float-gentle" />
        <div className="hero-orb-2" />

        <div className="row-between" style={{ position: 'relative', zIndex: 1, gap: 16 }}>
          <div className="stack-sm" style={{ flex: 1 }}>
            <span className="pill-badge" style={{ alignSelf: 'flex-start' }}>
              Your wellness journey.
            </span>
            <div style={{ fontSize: '1.12rem', fontWeight: 700, lineHeight: 1.3 }}>
              {wellnessScore >= 75
                ? 'Glowing with steady consistency'
                : wellnessScore > 0
                  ? 'Building gentle momentum'
                  : 'Ready for a calm, balanced day'}
            </div>
            <p className="subtitle" style={{ fontSize: '0.8rem' }}>
              Based on your logged water, steps, meals, and yoga practice today.
            </p>
          </div>

          <div className="stack-sm" style={{ alignItems: 'center' }}>
            <CircularProgress
              value={wellnessScore}
              max={100}
              size={88}
              strokeWidth={8}
              label={`${wellnessScore}%`}
              sublabel="today"
              accentStart="var(--section-achievement)"
              accentEnd="var(--champagne)"
            />
          </div>
        </div>
      </section>

      {/* 3. DAILY TRACKER SECTION (4 Cards) */}
      <section className="stack-sm">
        <div className="section-header" style={{ marginBottom: 2 }}>
          <h2 className="section-title">Daily Trackers</h2>
          <button type="button" className="btn-ghost" onClick={() => onNavigate('activity')}>
            All Logs <ArrowRight size={13} />
          </button>
        </div>

        <div className="trackers-grid-4">
          {/* 1. WATER INTAKE */}
          <div className="tracker-tile">
            <div className="row-between">
              <WaterGlassIllustration size={34} />
              <CircularProgress
                value={todayWaterMl}
                max={profile.waterGoalMl}
                size={44}
                strokeWidth={5}
                label={`${Math.round(waterRatio * 100)}%`}
                accentStart="var(--section-hydration)"
                accentEnd="var(--champagne)"
              />
            </div>
            <div>
              <div className="muted-note" style={{ fontWeight: 600 }}>
                Water Intake
              </div>
              <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 2 }}>
                {todayWaterMl} ml
              </div>
              <div className="muted-note" style={{ fontSize: '0.7rem' }}>
                of {profile.waterGoalMl} ml
              </div>
            </div>
            <div className="row-center" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ flex: 1, padding: '7px 8px', fontSize: '0.73rem' }}
                onClick={() => onQuickAddWater(250)}
              >
                <Plus size={13} /> 250ml
              </button>
              {todayWaterMl > 0 ? (
                <button
                  type="button"
                  className="btn-danger-soft"
                  style={{ padding: '7px 9px', fontSize: '0.73rem' }}
                  onClick={onResetWaterToday}
                  title="Reset today's water intake"
                  aria-label="Reset today's water intake"
                >
                  <RotateCcw size={13} />
                </button>
              ) : null}
            </div>
          </div>

          {/* 2. DAILY STEPS */}
          <button
            type="button"
            className="tracker-tile"
            onClick={() => onNavigate('activity')}
          >
            <div className="row-between" style={{ width: '100%' }}>
              <span
                className="pill-badge"
                style={{ padding: 8, borderRadius: 12 }}
              >
                <Footprints size={18} color="var(--section-activity)" />
              </span>
              <span className="muted-note" style={{ fontWeight: 700 }}>
                {Math.round(stepRatio * 100)}%
              </span>
            </div>
            <div>
              <div className="muted-note" style={{ fontWeight: 600 }}>
                Daily Steps
              </div>
              <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 2 }}>
                {todaySteps.toLocaleString()}
              </div>
              <div className="muted-note" style={{ fontSize: '0.7rem' }}>
                Target: {profile.stepGoal.toLocaleString()}
              </div>
            </div>
            <IOSProgressBar
              value={todaySteps}
              max={profile.stepGoal}
              color="var(--section-activity)"
              label="Daily step progress"
            />
          </button>

          {/* 3. YOGA PRACTICE */}
          <div className="tracker-tile">
            <div className="row-between">
              <YogaPoseGlyph size={34} />
              <span className="pill-badge" style={{ fontSize: '0.66rem', padding: '3px 8px' }}>
                {todayYogaSessions.length} done
              </span>
            </div>
            <div>
              <div className="muted-note" style={{ fontWeight: 600 }}>
                Yoga Practice
              </div>
              <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 2 }}>
                {todayYogaSessions.length > 0 ? `${todayYogaSessions.length} min` : '60s guided'}
              </div>
              <div className="muted-note" style={{ fontSize: '0.7rem' }}>
                {todayYogaSessions.length > 0 ? 'Session logged today' : 'Ready when you are'}
              </div>
            </div>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', padding: '7px 10px', fontSize: '0.75rem' }}
              onClick={() => onSelectYogaPose(recommendedPose)}
            >
              <Play size={12} fill="currentColor" /> Start Yoga
            </button>
          </div>

          {/* 4. CALORIES BURNED */}
          <button
            type="button"
            className="tracker-tile"
            onClick={() => onNavigate('activity')}
          >
            <div className="row-between" style={{ width: '100%' }}>
              <span
                className="pill-badge"
                style={{ padding: 8, borderRadius: 12, background: 'var(--champagne-soft)' }}
              >
                <Flame size={18} color="var(--section-activity)" />
              </span>
              <span className="pill-badge" style={{ fontSize: '0.63rem', padding: '2px 7px' }}>
                Est.
              </span>
            </div>
            <div>
              <div className="muted-note" style={{ fontWeight: 600 }}>
                Calories Burned
              </div>
              <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 2 }}>
                {estimatedCalories !== null ? `~${estimatedCalories} kcal` : '—'}
              </div>
              <div className="muted-note" style={{ fontSize: '0.7rem' }}>
                {hasActivityToday
                  ? `${todaySteps.toLocaleString()} steps • ${todayYogaSessions.length} yoga`
                  : 'Log steps or yoga first'}
              </div>
            </div>
            <IOSProgressBar
              value={hasActivityToday ? estimatedCalories : 0}
              max={250}
              color="var(--section-activity)"
              label="Estimated activity calories"
            />
          </button>
        </div>
      </section>

      {/* 4. TODAY'S MEALS (Horizontal Cards) */}
      <section className="stack-sm">
        <div className="section-header" style={{ marginBottom: 2 }}>
          <h2 className="section-title">Today&apos;s Meals</h2>
          <button type="button" className="btn-ghost" onClick={() => onNavigate('meals')}>
            View full meal plan <ArrowRight size={13} />
          </button>
        </div>

        {mealPreviewItems.length > 0 ? (
          <div className="meals-hscroll">
            {mealPreviewItems.map((item) => {
              const isDone = Boolean(dayCompletedMap[item.key]);
              return (
                <div key={item.key} className="meal-preview-card">
                  <div className="meal-art-banner">
                    <MealBowlIllustration variant={item.data.type} size={44} />
                    <button
                      type="button"
                      className={`meal-check-btn ${isDone ? 'checked' : ''}`}
                      onClick={() => onToggleMeal(mealDayKey, item.key)}
                      aria-label={`Mark ${item.data.type} as ${isDone ? 'incomplete' : 'completed'}`}
                    >
                      {isDone ? <Check size={14} strokeWidth={3} /> : null}
                    </button>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: 'var(--section-nutrition)',
                      }}
                    >
                      {item.data.type}
                    </div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        marginTop: 2,
                        lineHeight: 1.3,
                      }}
                    >
                      {item.data.title}
                    </div>
                  </div>
                  {item.data.portion ? (
                    <span className="muted-note" style={{ fontSize: '0.72rem' }}>
                      {item.data.portion}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="glass-card glass-card-tight row-between">
            <p className="subtitle" style={{ fontSize: '0.81rem' }}>
              Import or place <code>data/meal_plan_30day.json</code> to preview today&apos;s 4 meals.
            </p>
            <button type="button" className="btn-secondary" onClick={() => onNavigate('meals')}>
              Open Meals
            </button>
          </div>
        )}
      </section>

      {/* 5 & 6. FEATURED YOGA + WEEKLY WELLNESS (2-column on desktop/tablet) */}
      <div className="dashboard-split-2">
        <section className="featured-yoga-card">
        <div className="row-between">
          <div className="row-center">
            <Sparkles size={17} color="var(--section-yoga)" />
            <h2 className="section-title">Today&apos;s Yoga</h2>
          </div>
          <span className="pill-badge">{recommendedPose.difficulty}</span>
        </div>

        <div className="featured-yoga-thumb">
          <video
            src={`${recommendedPose.videoPath}#t=0.5`}
            muted
            playsInline
            preload="metadata"
            aria-label={recommendedPose.name}
          />
          <span
            className="pill-badge"
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              background: 'rgba(255,255,255,0.9)',
            }}
          >
            ~10s clip • 60s guided timer
          </span>
        </div>

        <div className="row-between" style={{ gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: '1rem' }}>{recommendedPose.name}</div>
            <p className="muted-note" style={{ marginTop: 2 }}>
              {recommendedPose.category} • {recommendedPose.steps.length} guided steps
            </p>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onSelectYogaPose(recommendedPose)}
          >
            <Play size={14} fill="currentColor" /> Start Session
          </button>
        </div>
      </section>

      {/* 6. WEEKLY WELLNESS */}
      <section className="glass-card stack-sm">
        <div className="section-header" style={{ marginBottom: 2 }}>
          <div>
            <h2 className="section-title">Weekly Wellness</h2>
            <p className="muted-note">
              {weeklyYogaCount} yoga session(s) • 7-day habit consistency
            </p>
          </div>
          <button type="button" className="btn-ghost" onClick={() => onNavigate('activity')}>
            Insights
          </button>
        </div>

        <div className="chart-bars" role="img" aria-label="7-day habit consistency chart">
          {weeklySummaries.map((day) => (
            <div key={day.key} className="chart-bar-col">
              <div className="chart-bar-track" title={`${day.dateLabel}: ${day.pct}%`}>
                <div className="chart-bar-fill" style={{ height: `${Math.max(8, day.pct)}%` }} />
              </div>
              <span className="chart-day-label">{day.shortLabel}</span>
            </div>
          ))}
        </div>
      </section>
      </div>

      {/* 7. INTEGRATED WELLNESS INSIGHTS */}
      <WellnessInsightsCard
        cycleLogs={cycleLogs}
        cycleSettings={cycleSettings}
        symptomsByDay={symptomsByDay}
        moodsByDay={moodsByDay}
        sleepLogs={sleepLogs}
        onNavigate={onNavigate}
      />

      {/* 8. DAILY MOTIVATION */}
      <section className="glass-card glass-card-tight row-between" style={{ gap: 14 }}>
        <LotusMoonIllustration size={52} />
        <div style={{ flex: 1 }}>
          <div className="row-center" style={{ marginBottom: 3 }}>
            <HeartHandshake size={14} color="var(--primary)" />
            <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--primary)' }}>
              Daily Motivation
            </span>
          </div>
          <p className="subtitle" style={{ fontSize: '0.83rem', fontStyle: 'italic' }}>
            &ldquo;{dailyQuote}&rdquo;
          </p>
        </div>
      </section>
    </div>
  );
}
