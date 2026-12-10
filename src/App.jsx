import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { Bell, X, LogOut } from 'lucide-react';
import IOSNavigation from './components/IOSNavigation';
import { BrandLogoMark } from './components/WellnessIllustrations';
import Home from './pages/Home';
import Login from './pages/Login';

const Meals = lazy(() => import('./pages/Meals'));
const Yoga = lazy(() => import('./pages/Yoga'));
const YogaDetails = lazy(() => import('./pages/YogaDetails'));
const Activity = lazy(() => import('./pages/Activity'));
const Profile = lazy(() => import('./pages/Profile'));
const CycleCalendar = lazy(() => import('./pages/CycleCalendar'));
const Symptoms = lazy(() => import('./pages/Symptoms'));
const Mood = lazy(() => import('./pages/Mood'));
const Sleep = lazy(() => import('./pages/Sleep'));
const SupportCenter = lazy(() => import('./pages/SupportCenter'));
const HumanChat = lazy(() => import('./pages/HumanChat'));
const BloomAIChat = lazy(() => import('./pages/BloomAIChat'));
const AdminSupportDashboard = lazy(() => import('./pages/AdminSupportDashboard'));
import {
  clearChatSessionTokens,
  logoutSessionTokens,
  getStoredAdminToken,
  getStoredUserToken,
  connectChatWebSocket,
} from './utils/chatClient';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useStepCounter } from './hooks/useStepCounter';
import { getTodayKey, getISTHourMinute } from './utils/dateKey';
import { fetchMealPlanFromPublic } from './utils/mealPlanLoader';
import { sendWellnessNotification } from './utils/notifications';
import LockScreen from './components/LockScreen';
import { hasPin } from './utils/pinLock';
import { clearAllAppData } from './utils/appData';
import {
  sanitizeProfile,
  sanitizeReminders,
  sanitizeEntriesByDay,
  sanitizeYogaByDay,
  sanitizeCompletedMeals,
  sanitizeBoolMap,
  sanitizeBool,
  sanitizeTheme,
  sanitizeMealDay,
  sanitizeMealPlanOrNull,
  sanitizeCustomMealPlan,
  sanitizeCycleLogs,
  sanitizeCycleSettings,
  sanitizeSymptomsByDay,
  sanitizeCustomSymptoms,
  sanitizeMoodsByDay,
  sanitizeSleepLogs,
} from './utils/sanitize';

const sanitizeStepsByDay = sanitizeEntriesByDay('steps', 100000, { sources: ['manual', 'device'] });
const sanitizeWaterByDay = sanitizeEntriesByDay('amount', 3000);

const DEFAULT_PROFILE = {
  name: '',
  age: '',
  heightCm: '',
  weightKg: '',
  focus: 'Balanced Routine',
  stepGoal: 6000,
  waterGoalMl: 2200,
};

const DEFAULT_REMINDERS = {
  water: { label: 'Drink Water', time: '10:00', enabled: true },
  steps: { label: 'Daily Steps Check-In', time: '16:30', enabled: true },
  yoga: { label: 'Yoga Practice', time: '18:00', enabled: true },
  meals: { label: 'Nourishing Meal Reminder', time: '13:00', enabled: false },
  period: { label: 'Cycle Check-In', time: '09:00', enabled: false },
  symptoms: { label: 'Daily Symptom Check-In', time: '20:00', enabled: false },
  mood: { label: 'Daily Mood Check-In', time: '20:30', enabled: false },
  sleep: { label: 'Sleep Log Morning Check-In', time: '07:30', enabled: false },
  bedtime: { label: 'Bedtime Wind-Down', time: '22:00', enabled: false },
};

const AUTO_LOCK_MS = 30000; // lock again after the app has been in the background this long

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [supportChannel, setSupportChannel] = useState('center');
  const [selectedYogaPose, setSelectedYogaPose] = useState(null);
  const [toast, setToast] = useState(null);

  const [profile, setProfile] = useLocalStorage('lunaflow_profile', DEFAULT_PROFILE, sanitizeProfile(DEFAULT_PROFILE));
  const [reminders, setReminders] = useLocalStorage('lunaflow_reminders', DEFAULT_REMINDERS, sanitizeReminders(DEFAULT_REMINDERS));
  const [stepsByDay, setStepsByDay] = useLocalStorage('lunaflow_steps_by_day', {}, sanitizeStepsByDay);
  const [waterByDay, setWaterByDay] = useLocalStorage('lunaflow_water_by_day', {}, sanitizeWaterByDay);
  const [yogaByDay, setYogaByDay] = useLocalStorage('lunaflow_yoga_by_day', {}, sanitizeYogaByDay);
  const [completedMeals, setCompletedMeals] = useLocalStorage('lunaflow_completed_meals', {}, sanitizeCompletedMeals);
  const [checkedGroceries, setCheckedGroceries] = useLocalStorage('lunaflow_groceries', {}, sanitizeBoolMap());
  const [checkedHabits, setCheckedHabits] = useLocalStorage('lunaflow_meal_habits', {}, sanitizeBoolMap());
  const [selectedMealDay, setSelectedMealDay] = useLocalStorage('lunaflow_selected_meal_day', 1, sanitizeMealDay);
  const [customMealPlan, setCustomMealPlan] = useLocalStorage('lunaflow_custom_meal_plan', null, sanitizeMealPlanOrNull);
  const [isLoggedIn, setIsLoggedIn] = useLocalStorage('lunaflow_logged_in', false, sanitizeBool(false));
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorage('lunaflow_sidebar_collapsed', false, sanitizeBool(false));
  const [theme, setTheme] = useLocalStorage('lunaflow_theme_mode', 'system', sanitizeTheme);
  const [cycleLogs, setCycleLogs] = useLocalStorage('lunaflow_cycle_logs', {}, sanitizeCycleLogs);
  const [cycleSettings, setCycleSettings] = useLocalStorage(
    'lunaflow_cycle_settings',
    { predictionsEnabled: true },
    sanitizeCycleSettings
  );
  const [symptomsByDay, setSymptomsByDay] = useLocalStorage(
    'lunaflow_symptoms_by_day',
    {},
    sanitizeSymptomsByDay
  );
  const [customSymptoms, setCustomSymptoms] = useLocalStorage(
    'lunaflow_custom_symptoms',
    [],
    sanitizeCustomSymptoms
  );
  const [moodsByDay, setMoodsByDay] = useLocalStorage('lunaflow_moods_by_day', {}, sanitizeMoodsByDay);
  const [sleepLogs, setSleepLogs] = useLocalStorage('lunaflow_sleep_logs', [], sanitizeSleepLogs);

  const [mealPlan, setMealPlan] = useState(customMealPlan);
  const [mealPlanError, setMealPlanError] = useState('');
  const [locked, setLocked] = useState(hasPin);
  const [pinEnabled, setPinEnabled] = useState(hasPin);

  const todayKey = getTodayKey();
  const lastFiredRemindersRef = useRef({});

  useEffect(() => {
    const applyResolvedTheme = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const resolved = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
      document.documentElement.setAttribute('data-theme', resolved === 'dark' ? 'dark' : 'light');
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', resolved === 'dark' ? '#17110F' : '#FFF8F2');
      }
    };

    applyResolvedTheme();

    if (theme === 'system' && typeof window !== 'undefined' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener('change', applyResolvedTheme);
      return () => mql.removeEventListener('change', applyResolvedTheme);
    }
    return undefined;
  }, [theme]);

  // Dynamically load data/meal_plan_30day.json on mount when no custom/edited plan is saved
  useEffect(() => {
    if (customMealPlan) return undefined;
    let active = true;
    fetchMealPlanFromPublic()
      .then((loaded) => {
        if (!active) return;
        setMealPlan(loaded);
        setMealPlanError('');
      })
      .catch((err) => {
        if (!active) return;
        setMealPlan(null);
        setMealPlanError(err.message || 'Unable to load data/meal_plan_30day.json');
      });
    return () => {
      active = false;
    };
  }, [customMealPlan]);

  // Auto-dismiss in-app toast
  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Re-lock after the app has been in the background for a while
  useEffect(() => {
    if (!pinEnabled) return undefined;
    let hiddenAt = null;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        if (Date.now() - hiddenAt >= AUTO_LOCK_MS) setLocked(true);
        hiddenAt = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pinEnabled]);

  // Check scheduled reminders once per minute while app is open
  useEffect(() => {
    const checkReminders = () => {
      const { hhmm } = getISTHourMinute();
      Object.entries(reminders || {}).forEach(([key, cfg]) => {
        if (cfg?.enabled && cfg.time === hhmm) {
          const dedupKey = `${key}-${todayKey}-${hhmm}`;
          if (lastFiredRemindersRef.current[dedupKey]) return;
          lastFiredRemindersRef.current[dedupKey] = true;
          const isSensitive = key === 'period' || key === 'symptoms';
          sendWellnessNotification('GlowWithMe Reminder', `Time for: ${cfg.label}`, setToast, {
            sensitive: isSensitive,
          });
        }
      });
    };
    const interval = window.setInterval(checkReminders, 60000);
    return () => window.clearInterval(interval);
  }, [reminders, todayKey]);

  const todayStepsEntries = stepsByDay[todayKey] || [];
  const todayWaterEntries = waterByDay[todayKey] || [];
  const todayYogaSessions = yogaByDay[todayKey] || [];

  const todayStepsTotal = todayStepsEntries.reduce((s, e) => s + Number(e.steps || 0), 0);
  const todayWaterTotal = todayWaterEntries.reduce((s, e) => s + Number(e.amount || 0), 0);

  const todayMealDayKey = `day-${selectedMealDay}`;
  const todayMealsCompletedCount = Object.values(completedMeals[todayMealDayKey] || {}).filter(
    Boolean
  ).length;

  const lastStepGoalNotifiedDayRef = useRef('');

  const handleAddSteps = useCallback(
    (steps, source = 'device') => {
      const safeSteps = Math.round(Number(steps || 0));
      if (!Number.isFinite(safeSteps) || safeSteps <= 0) return;
      let reachedGoal = false;
      setStepsByDay((prev) => {
        const current = prev[todayKey] || [];
        let nextList;
        if (source === 'device') {
          const existingIdx = current.findIndex((e) => e.source === 'device');
          if (existingIdx >= 0) {
            nextList = current.map((e, idx) =>
              idx === existingIdx
                ? {
                    ...e,
                    steps: Number(e.steps || 0) + safeSteps,
                    timestamp: new Date().toISOString(),
                  }
                : e
            );
          } else {
            nextList = [
              {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                steps: safeSteps,
                source: 'device',
                timestamp: new Date().toISOString(),
              },
              ...current,
            ];
          }
        } else {
          nextList = [
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              steps: safeSteps,
              source,
              timestamp: new Date().toISOString(),
            },
            ...current,
          ];
        }
        const newTotal = nextList.reduce((s, e) => s + Number(e.steps || 0), 0);
        const prevTotal = current.reduce((s, e) => s + Number(e.steps || 0), 0);
        if (prevTotal < profile.stepGoal && newTotal >= profile.stepGoal) {
          reachedGoal = true;
        }
        return { ...prev, [todayKey]: nextList };
      });
      if (reachedGoal && lastStepGoalNotifiedDayRef.current !== todayKey) {
        lastStepGoalNotifiedDayRef.current = todayKey;
        sendWellnessNotification(
          'Step Goal Reached!',
          `You reached your ${profile.stepGoal.toLocaleString()} step goal today.`,
          setToast
        );
      }
    },
    [todayKey, profile.stepGoal, setStepsByDay]
  );

  const handleSetDeviceSteps = useCallback(
    (totalSteps) => {
      const safeTotal = Math.max(0, Math.round(Number(totalSteps || 0)));
      if (!Number.isFinite(safeTotal)) return;
      let reachedGoal = false;
      setStepsByDay((prev) => {
        const current = prev[todayKey] || [];
        const existingIdx = current.findIndex((e) => e.source === 'device');
        const nextList =
          existingIdx >= 0
            ? current.map((e, idx) =>
                idx === existingIdx
                  ? { ...e, steps: safeTotal, timestamp: new Date().toISOString() }
                  : e
              )
            : [
                {
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  steps: safeTotal,
                  source: 'device',
                  timestamp: new Date().toISOString(),
                },
                ...current,
              ];
        const newTotal = nextList.reduce((s, e) => s + Number(e.steps || 0), 0);
        const prevTotal = current.reduce((s, e) => s + Number(e.steps || 0), 0);
        if (prevTotal < profile.stepGoal && newTotal >= profile.stepGoal) {
          reachedGoal = true;
        }
        return { ...prev, [todayKey]: nextList };
      });
      if (reachedGoal && lastStepGoalNotifiedDayRef.current !== todayKey) {
        lastStepGoalNotifiedDayRef.current = todayKey;
        sendWellnessNotification(
          'Step Goal Reached!',
          `You reached your ${profile.stepGoal.toLocaleString()} step goal today.`,
          setToast
        );
      }
    },
    [todayKey, profile.stepGoal, setStepsByDay]
  );

  const [debugStepPanel, setDebugStepPanel] = useState(false);

  const handleDetectedStep = useCallback(
    (stepsAdded) => {
      handleAddSteps(stepsAdded, 'device');
    },
    [handleAddSteps]
  );

  const todayDeviceSteps = todayStepsEntries
    .filter((e) => e.source === 'device')
    .reduce((sum, e) => sum + Number(e.steps || 0), 0);

  const stepCounter = useStepCounter({
    enabled: Boolean(isLoggedIn && !locked),
    initialDeviceSteps: todayDeviceSteps,
    debugEnabled: debugStepPanel,
    onStep: handleDetectedStep,
    onSetTotalSteps: handleSetDeviceSteps,
  });

  const handleResetStepsToday = useCallback(() => {
    stepCounter.resetNativeBaseline?.();
    setStepsByDay((prev) => ({
      ...prev,
      [todayKey]: [],
    }));
  }, [todayKey, setStepsByDay, stepCounter]);

  const handleAddWater = useCallback(
    (amount) => {
      setWaterByDay((prev) => {
        const current = prev[todayKey] || [];
        const nextList = [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            amount,
            timestamp: new Date().toISOString(),
          },
          ...current,
        ];
        const newTotal = nextList.reduce((s, e) => s + Number(e.amount || 0), 0);
        const prevTotal = current.reduce((s, e) => s + Number(e.amount || 0), 0);
        if (prevTotal < profile.waterGoalMl && newTotal >= profile.waterGoalMl) {
          sendWellnessNotification(
            'Hydration Goal Reached!',
            `You reached ${profile.waterGoalMl} ml of water today.`,
            setToast
          );
        }
        return { ...prev, [todayKey]: nextList };
      });
    },
    [todayKey, profile.waterGoalMl, setWaterByDay]
  );

  const handleRemoveWaterEntry = useCallback(
    (id) => {
      setWaterByDay((prev) => ({
        ...prev,
        [todayKey]: (prev[todayKey] || []).filter((e) => e.id !== id),
      }));
    },
    [todayKey, setWaterByDay]
  );

  const handleEditWaterEntry = useCallback(
    (id, amount) => {
      setWaterByDay((prev) => ({
        ...prev,
        [todayKey]: (prev[todayKey] || []).map((e) => (e.id === id ? { ...e, amount } : e)),
      }));
    },
    [todayKey, setWaterByDay]
  );

  const handleResetWaterToday = useCallback(() => {
    setWaterByDay((prev) => ({ ...prev, [todayKey]: [] }));
  }, [todayKey, setWaterByDay]);

  const handleMarkYogaCompleted = useCallback(
    (pose) => {
      setYogaByDay((prev) => {
        const current = prev[todayKey] || [];
        return {
          ...prev,
          [todayKey]: [
            {
              id: `${Date.now()}-${pose.id}`,
              poseId: pose.id,
              poseName: pose.name,
              timestamp: new Date().toISOString(),
            },
            ...current,
          ],
        };
      });
      setToast({
        id: Date.now(),
        title: 'Yoga Session Logged',
        body: `Completed ${pose.shortName || pose.name}.`,
      });
    },
    [todayKey, setYogaByDay]
  );

  const handleToggleMeal = useCallback(
    (dayKey, mealKey) => {
      setCompletedMeals((prev) => {
        const dayObj = prev[dayKey] || {};
        return {
          ...prev,
          [dayKey]: {
            ...dayObj,
            [mealKey]: !dayObj[mealKey],
          },
        };
      });
    },
    [setCompletedMeals]
  );

  const handleEditMeal = useCallback(
    (dayNumber, mealKey, updatedMeal) => {
      setMealPlan((prev) => {
        if (!prev?.days) return prev;
        const nextPlan = sanitizeCustomMealPlan({
          ...prev,
          days: prev.days.map((d) =>
            d.day === dayNumber ? { ...d, [mealKey]: updatedMeal } : d
          ),
        });
        if (!nextPlan) return prev;
        setCustomMealPlan(nextPlan);
        return nextPlan;
      });
      setToast({
        id: Date.now(),
        title: 'Meal Updated',
        body: `Saved changes to Day ${dayNumber} ${updatedMeal.type}.`,
      });
    },
    [setCustomMealPlan]
  );

  const handleToggleGrocery = useCallback(
    (label) => {
      setCheckedGroceries((prev) => ({ ...prev, [label]: !prev[label] }));
    },
    [setCheckedGroceries]
  );

  const handleToggleHabit = useCallback(
    (habitId) => {
      setCheckedHabits((prev) => ({ ...prev, [habitId]: !prev[habitId] }));
    },
    [setCheckedHabits]
  );

  const handleUpdateProfile = useCallback(
    (patch) => setProfile((prev) => ({ ...prev, ...patch })),
    [setProfile]
  );

  const handleUpdateReminder = useCallback(
    (key, patch) => {
      setReminders((prev) => ({
        ...prev,
        [key]: { ...prev[key], ...patch },
      }));
    },
    [setReminders]
  );

  const handleSnoozeReminder = useCallback(
    (key) => {
      const { hour, minute } = getISTHourMinute(new Date(Date.now() + 15 * 60_000));
      const nextTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      setReminders((prev) => ({
        ...prev,
        [key]: { ...prev[key], time: nextTime, enabled: true },
      }));
      setToast({
        id: Date.now(),
        title: 'Reminder Snoozed',
        body: `Moved to ${nextTime} IST (+15 min).`,
      });
    },
    [setReminders]
  );

  const handleExportData = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      cycleLogs,
      cycleSettings,
      symptomsByDay,
      moodsByDay,
      sleepLogs,
      stepsByDay,
      waterByDay,
      yogaByDay,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `glowwithme-wellness-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [
    profile,
    cycleLogs,
    cycleSettings,
    symptomsByDay,
    moodsByDay,
    sleepLogs,
    stepsByDay,
    waterByDay,
    yogaByDay,
    todayKey,
  ]);

  const handleManualLogout = useCallback(async () => {
    await logoutSessionTokens().catch(() => {});
    setSupportChannel('center');
    setSelectedYogaPose(null);
    setActiveTab('home');
    setIsLoggedIn(false);
    setToast({
      id: Date.now(),
      title: 'Logged Out',
      body: 'You have been signed out. Your saved wellness data remains on this device.',
    });
  }, [setIsLoggedIn]);

  const handleResetAllData = () => {
    // Remove every stored key (profile, logs, PIN...) rather than overwriting with defaults, then restart clean.
    clearAllAppData();
    clearChatSessionTokens({ clearUserId: true });
    window.location.reload();
  };

  const [adminUnreadCount, setAdminUnreadCount] = useState(0);
  const [userUnreadCount, setUserUnreadCount] = useState(0);
  const adminToken = isLoggedIn ? getStoredAdminToken() : '';
  const userToken = isLoggedIn && !adminToken ? getStoredUserToken() : '';

  useEffect(() => {
    if (!adminToken || (activeTab === 'support' && supportChannel === 'admin')) {
      return undefined;
    }
    const client = connectChatWebSocket(adminToken, {
      onEvent: (evt) => {
        if (evt.type === 'conversation:new' && evt.conversation) {
          setAdminUnreadCount((c) => c + 1);
          sendWellnessNotification(
            'New Support Chat',
            `${evt.conversation.user_name || 'A user'} started a chat conversation.`,
            setToast
          );
          return;
        }
        if (evt.type === 'message:new' && evt.message?.sender_role === 'user') {
          setAdminUnreadCount((c) => c + 1);
          sendWellnessNotification(
            'New User Message',
            evt.message.message_content?.slice(0, 80) || 'A user sent a support message.',
            setToast
          );
        }
      },
    });
    return () => client?.close();
  }, [adminToken, activeTab, supportChannel]);

  useEffect(() => {
    if (!userToken || (activeTab === 'support' && supportChannel === 'human')) {
      return undefined;
    }
    const client = connectChatWebSocket(userToken, {
      onEvent: (evt) => {
        if (evt.type === 'message:new' && evt.message?.sender_role === 'admin') {
          setUserUnreadCount((c) => c + 1);
          sendWellnessNotification(
            'Support Reply',
            evt.message.message_content?.slice(0, 80) ||
              'Human Support Representative replied to your chat.',
            setToast
          );
        }
      },
    });
    return () => client?.close();
  }, [userToken, activeTab, supportChannel]);

  const handleNavigate = (tab) => {
    setSelectedYogaPose(null);
    if (tab === 'support') {
      setSupportChannel('center');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    window.__glowHandleBack = () => {
      if (locked || !isLoggedIn) return false;
      if (selectedYogaPose) {
        setSelectedYogaPose(null);
        return true;
      }
      if (activeTab === 'support' && supportChannel !== 'center') {
        setSupportChannel('center');
        return true;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    };
    return () => {
      delete window.__glowHandleBack;
    };
  }, [locked, isLoggedIn, selectedYogaPose, activeTab, supportChannel]);

  const completedPosesToday = todayYogaSessions.map((s) => s.poseId);

  if (locked) {
    return (
      <div className="ios-layout">
        <div className="app-shell">
          <main>
            <LockScreen onUnlock={() => setLocked(false)} />
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="ios-layout">
      {isLoggedIn ? (
        <IOSNavigation
          activeTab={activeTab}
          onNavigate={handleNavigate}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onLogout={handleManualLogout}
          hideMobileNav={Boolean(
            (activeTab === 'support' && supportChannel !== 'center') || selectedYogaPose
          )}
        />
      ) : null}

      <div className="app-shell">
        <div className="view-mode-bar">
          <button
            type="button"
            className="row-center"
            style={{ gap: 8, textAlign: 'left' }}
            onClick={() => handleNavigate('home')}
            aria-label="Go to GlowWithMe home"
          >
            <BrandLogoMark size={26} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.82rem', lineHeight: 1.1 }}>
                GlowWithMe
              </div>
              <div className="muted-note" style={{ fontSize: '0.66rem', lineHeight: 1.1 }}>
                Bloom into balance.
              </div>
            </div>
          </button>

          {isLoggedIn ? (
            <div className="row-center" style={{ gap: 8 }}>
              {adminToken ? (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{
                    padding: '7px 11px',
                    fontSize: '0.76rem',
                    borderColor: adminUnreadCount > 0 ? 'var(--primary)' : undefined,
                    background: adminUnreadCount > 0 ? 'var(--champagne-soft)' : undefined,
                    color: adminUnreadCount > 0 ? 'var(--primary)' : undefined,
                  }}
                  onClick={() => {
                    setAdminUnreadCount(0);
                    setSelectedYogaPose(null);
                    setActiveTab('support');
                    setSupportChannel('admin');
                  }}
                  aria-label="Open admin support notifications"
                  title="Admin Support Notifications"
                >
                  <Bell size={14} />
                  {adminUnreadCount > 0 ? ` ${adminUnreadCount} New` : ' Alerts'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{
                    padding: '7px 11px',
                    fontSize: '0.76rem',
                    borderColor: userUnreadCount > 0 ? 'var(--primary)' : undefined,
                    background: userUnreadCount > 0 ? 'var(--champagne-soft)' : undefined,
                    color: userUnreadCount > 0 ? 'var(--primary)' : undefined,
                  }}
                  onClick={() => {
                    setUserUnreadCount(0);
                    setSelectedYogaPose(null);
                    setActiveTab('support');
                    setSupportChannel('human');
                  }}
                  aria-label="Open support chat notifications"
                  title="Support Chat Notifications"
                >
                  <Bell size={14} />
                  {userUnreadCount > 0 ? ` ${userUnreadCount} New` : ' Alerts'}
                </button>
              )}
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '7px 12px', fontSize: '0.76rem', color: 'var(--danger-text)' }}
                onClick={handleManualLogout}
                aria-label="Log out"
                title="Log Out"
              >
                <LogOut size={14} /> Log Out
              </button>
            </div>
          ) : null}
        </div>

      {toast ? (
        <div className="inapp-toast" role="status" aria-live="polite">
          <div className="row-center" style={{ gap: 10 }}>
            <Bell size={18} color="var(--primary)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{toast.title}</div>
              <div className="muted-note">{toast.body}</div>
            </div>
          </div>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">
            <X size={16} color="var(--text-muted)" />
          </button>
        </div>
      ) : null}

      <main>
        <Suspense fallback={<div className="glass-card muted-note">Loading...</div>}>
        {!isLoggedIn ? (
          <Login
            initialProfile={profile}
            onCompleteLogin={(details) => {
              handleUpdateProfile(details);
              setIsLoggedIn(true);
              setActiveTab('home');
            }}
            onAdminLoginSuccess={(adminUser) => {
              if (adminUser?.displayName) {
                handleUpdateProfile({ name: adminUser.displayName });
              }
              setIsLoggedIn(true);
              setActiveTab('support');
              setSupportChannel('admin');
            }}
          />
        ) : null}

        {isLoggedIn && activeTab === 'home' ? (
          <Home
            profile={profile}
            todayKey={todayKey}
            todaySteps={todayStepsTotal}
            todayWaterMl={todayWaterTotal}
            todayYogaSessions={todayYogaSessions}
            todayMealsCompletedCount={todayMealsCompletedCount}
            completedMeals={completedMeals}
            mealPlan={mealPlan}
            selectedMealDay={selectedMealDay}
            reminders={reminders}
            allWaterByDay={waterByDay}
            allStepsByDay={stepsByDay}
            allYogaByDay={yogaByDay}
            cycleLogs={cycleLogs}
            cycleSettings={cycleSettings}
            symptomsByDay={symptomsByDay}
            moodsByDay={moodsByDay}
            sleepLogs={sleepLogs}
            onQuickAddWater={handleAddWater}
            onResetWaterToday={handleResetWaterToday}
            onToggleMeal={handleToggleMeal}
            onNavigate={handleNavigate}
            onSelectYogaPose={(pose) => {
              setActiveTab('yoga');
              setSelectedYogaPose(pose);
            }}
          />
        ) : null}

        {isLoggedIn && activeTab === 'cycle' ? (
          <CycleCalendar
            todayKey={todayKey}
            cycleLogs={cycleLogs}
            cycleSettings={cycleSettings}
            onSaveDayLog={(dateKey, entry) => {
              setCycleLogs((prev) => ({ ...prev, [dateKey]: entry }));
              setToast({ id: Date.now(), title: 'Cycle Updated', body: `Saved log for ${dateKey}.` });
            }}
            onDeleteDayLog={(dateKey) => {
              setCycleLogs((prev) => {
                const next = { ...prev };
                delete next[dateKey];
                return next;
              });
            }}
            onTogglePredictions={(enabled) =>
              setCycleSettings((prev) => ({ ...prev, predictionsEnabled: enabled }))
            }
          />
        ) : null}

        {isLoggedIn && activeTab === 'symptoms' ? (
          <Symptoms
            todayKey={todayKey}
            symptomsByDay={symptomsByDay}
            cycleLogs={cycleLogs}
            customSymptoms={customSymptoms}
            onAddSymptom={(dateKey, entry) => {
              setSymptomsByDay((prev) => ({
                ...prev,
                [dateKey]: [
                  { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...entry },
                  ...(prev[dateKey] || []),
                ],
              }));
            }}
            onUpdateSymptom={(dateKey, id, patch) => {
              setSymptomsByDay((prev) => ({
                ...prev,
                [dateKey]: (prev[dateKey] || []).map((item) =>
                  item.id === id ? { ...item, ...patch } : item
                ),
              }));
            }}
            onDeleteSymptom={(dateKey, id) => {
              setSymptomsByDay((prev) => ({
                ...prev,
                [dateKey]: (prev[dateKey] || []).filter((item) => item.id !== id),
              }));
            }}
            onAddCustomSymptom={(sym) => {
              setCustomSymptoms((prev) => [sym, ...prev]);
            }}
          />
        ) : null}

        {isLoggedIn && activeTab === 'mood' ? (
          <Mood
            todayKey={todayKey}
            moodsByDay={moodsByDay}
            onAddMood={(dateKey, entry) => {
              setMoodsByDay((prev) => ({
                ...prev,
                [dateKey]: [
                  { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...entry },
                  ...(prev[dateKey] || []),
                ],
              }));
            }}
            onDeleteMood={(dateKey, id) => {
              setMoodsByDay((prev) => ({
                ...prev,
                [dateKey]: (prev[dateKey] || []).filter((item) => item.id !== id),
              }));
            }}
          />
        ) : null}

        {isLoggedIn && activeTab === 'sleep' ? (
          <Sleep
            todayKey={todayKey}
            sleepLogs={sleepLogs}
            onAddSleepLog={(entry) => {
              setSleepLogs((prev) => [
                { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...entry },
                ...prev,
              ]);
            }}
            onDeleteSleepLog={(id) => {
              setSleepLogs((prev) => prev.filter((item) => item.id !== id));
            }}
            bedtimeReminderEnabled={Boolean(reminders?.bedtime?.enabled)}
            onToggleBedtimeReminder={() =>
              handleUpdateReminder('bedtime', { enabled: !reminders?.bedtime?.enabled })
            }
          />
        ) : null}

        {isLoggedIn && activeTab === 'meals' ? (
          <Meals
            mealPlan={mealPlan}
            mealPlanError={mealPlanError}
            selectedDay={selectedMealDay}
            onSelectDay={setSelectedMealDay}
            completedMeals={completedMeals}
            onToggleMeal={handleToggleMeal}
            onEditMeal={handleEditMeal}
            checkedGroceries={checkedGroceries}
            onToggleGrocery={handleToggleGrocery}
            checkedHabits={checkedHabits}
            onToggleHabit={handleToggleHabit}
          />
        ) : null}

        {isLoggedIn && activeTab === 'yoga' && !selectedYogaPose ? (
          <Yoga
            completedPosesToday={completedPosesToday}
            onSelectPose={(pose) => {
              setSelectedYogaPose(pose);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : null}

        {isLoggedIn && activeTab === 'yoga' && selectedYogaPose ? (
          <YogaDetails
            key={selectedYogaPose.id}
            pose={selectedYogaPose}
            isCompletedToday={completedPosesToday.includes(selectedYogaPose.id)}
            onBack={() => setSelectedYogaPose(null)}
            onMarkCompleted={handleMarkYogaCompleted}
          />
        ) : null}

        {isLoggedIn && activeTab === 'activity' ? (
          <Activity
            profile={profile}
            todayKey={todayKey}
            todayStepsEntries={todayStepsEntries}
            todayWaterEntries={todayWaterEntries}
            todayYogaSessions={todayYogaSessions}
            allStepsByDay={stepsByDay}
            allWaterByDay={waterByDay}
            allYogaByDay={yogaByDay}
            completedMeals={completedMeals}
            reminders={reminders}
            onAddSteps={handleAddSteps}
            onResetStepsToday={handleResetStepsToday}
            onUpdateStepGoal={(nextGoal) => handleUpdateProfile({ stepGoal: nextGoal })}
            accelerometerStatus={stepCounter.status}
            stepSourceMode={stepCounter.sourceMode}
            nativePermissionDenied={stepCounter.nativePermissionDenied}
            onRequestAccelerometer={stepCounter.requestPermission}
            isStepListening={stepCounter.isListening}
            onStartStepCounter={stepCounter.start}
            onStopStepCounter={stepCounter.stop}
            stepDebugData={stepCounter.debugData}
            debugStepPanel={debugStepPanel}
            onToggleStepDebug={() => setDebugStepPanel((v) => !v)}
            getStepDebugLog={stepCounter.getDebugLogText}
            onAddWater={handleAddWater}
            onEditWaterEntry={handleEditWaterEntry}
            onRemoveWaterEntry={handleRemoveWaterEntry}
            onResetWaterToday={handleResetWaterToday}
            onToggleWaterReminder={() =>
              handleUpdateReminder('water', { enabled: !reminders?.water?.enabled })
            }
          />
        ) : null}

        {isLoggedIn && activeTab === 'support' && supportChannel === 'center' ? (
          <SupportCenter
            profileName={profile.name}
            onOpenHumanChat={() => setSupportChannel('human')}
            onOpenBloomAI={() => setSupportChannel('ai')}
            onOpenAdminPortal={() => setSupportChannel('admin')}
          />
        ) : null}

        {isLoggedIn && activeTab === 'support' && supportChannel === 'human' ? (
          <HumanChat
            profileName={profile.name}
            onBack={() => setSupportChannel('center')}
            onNotifyReply={(info) => {
              setUserUnreadCount((c) => c + 1);
              sendWellnessNotification(
                info?.title || 'GlowWithMe Support',
                info?.body || 'New reply in your support conversation.',
                setToast,
                { sensitive: true }
              );
            }}
          />
        ) : null}

        {isLoggedIn && activeTab === 'support' && supportChannel === 'ai' ? (
          <BloomAIChat
            profileName={profile.name}
            consentedSummary={{
              stepGoal: profile.stepGoal,
              waterGoalMl: profile.waterGoalMl,
              loggedCycleDays: Object.keys(cycleLogs || {}).length,
              loggedSleepSessions: sleepLogs.length,
            }}
            onBack={() => setSupportChannel('center')}
            onEscalateToHuman={() => setSupportChannel('human')}
          />
        ) : null}

        {isLoggedIn && activeTab === 'support' && supportChannel === 'admin' ? (
          <AdminSupportDashboard
            onBack={() => setSupportChannel('center')}
            onNotifyAssignment={(info) => {
              setAdminUnreadCount((c) => c + 1);
              sendWellnessNotification(
                info?.title || 'Admin Queue',
                info?.body || 'A new support conversation has arrived.',
                setToast
              );
            }}
          />
        ) : null}

        {isLoggedIn && activeTab === 'profile' ? (
          <Profile
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            theme={theme}
            onChangeTheme={setTheme}
            reminders={reminders}
            onUpdateReminder={handleUpdateReminder}
            onSnoozeReminder={handleSnoozeReminder}
            onTestReminder={() =>
              sendWellnessNotification(
                'GlowWithMe Reminder',
                'Take a sip of water and check in with your breath.',
                setToast
              )
            }
            onLocalLogout={handleManualLogout}
            onExportData={handleExportData}
            onResetAllData={handleResetAllData}
            onAppLockChanged={setPinEnabled}
          />
        ) : null}
        </Suspense>
      </main>

      </div>
    </div>
  );
}
