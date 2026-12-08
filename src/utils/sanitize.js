// Validation / sanitising for everything read from or written to localStorage.
// Data in localStorage can be corrupted, edited by the user, or written by other scripts on the same origin
// (e.g. other GitHub Pages projects under the same username). It must never be trusted to have the right shape.

export const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function cleanText(v, max = 60, { multiline = false } = {}) {
  if (typeof v !== 'string') return '';
  const stripped = multiline ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '') : v.replace(/[\u0000-\u001F\u007F]/g, '');
  return stripped.slice(0, max);
}

export function clampInt(v, min, max, fallback) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

const isoOrEmpty = (v) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v.slice(0, 40) : '');
const bool = (v) => v === true;

// ---- profile -----------------------------------------------------------------------------------------------
const FOCUS = ['Balanced Routine', 'Gentle Movement', 'Mindful Nutrition', 'Hydration & Rest'];
// Keeps what the user is typing (e.g. "60.") but rejects non-numeric text and caps the maximum.
function numberString(x, max, allowDecimal) {
  const m = /^(\d{0,6})(?:\.(\d*))?$/.exec(String(x ?? '').trim());
  if (!m || (m[2] !== undefined && !allowDecimal)) return '';
  const whole = m[1];
  if (whole === '' ) return '';
  const s = m[2] !== undefined ? `${whole}.${m[2].slice(0, 1)}` : whole;
  return Number(s) > max ? String(max) : s;
}

export const sanitizeProfile = (defaults) => (v) => {
  const p = isPlainObject(v) ? v : {};
  return {
    name: cleanText(p.name, 40),
    age: numberString(p.age, 110, false),
    heightCm: numberString(p.heightCm, 250, false),
    weightKg: numberString(p.weightKg, 250, true),
    focus: FOCUS.includes(p.focus) ? p.focus : defaults.focus,
    stepGoal: clampInt(p.stepGoal, 500, 50000, defaults.stepGoal),
    waterGoalMl: clampInt(p.waterGoalMl, 500, 6000, defaults.waterGoalMl),
  };
};

// ---- reminders ---------------------------------------------------------------------------------------------
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const sanitizeReminders = (defaults) => (v) => {
  const src = isPlainObject(v) ? v : {};
  return Object.fromEntries(Object.entries(defaults).map(([key, def]) => {
    const r = isPlainObject(src[key]) ? src[key] : {};
    return [key, { label: def.label, time: HHMM.test(r.time) ? r.time : def.time, enabled: typeof r.enabled === 'boolean' ? r.enabled : def.enabled }];
  }));
};

// ---- per-day logs ------------------------------------------------------------------------------------------
const MAX_ENTRIES_PER_DAY = 500;
export const sanitizeEntriesByDay = (field, max, { sources } = {}) => (v) => {
  if (!isPlainObject(v)) return {};
  const out = {};
  for (const [day, list] of Object.entries(v)) {
    if (!DATE_KEY.test(day) || !Array.isArray(list)) continue;
    const clean = [];
    list.slice(0, MAX_ENTRIES_PER_DAY).forEach((e, i) => {
      if (!isPlainObject(e)) return;
      const n = Math.round(Number(e[field]));
      if (!Number.isFinite(n) || n < 1 || n > max) return;
      const entry = { id: cleanText(e.id, 60) || `restored-${day}-${i}`, [field]: n, timestamp: isoOrEmpty(e.timestamp) };
      if (sources) entry.source = sources.includes(e.source) ? e.source : sources[0];
      clean.push(entry);
    });
    out[day] = clean;
  }
  return out;
};

export const sanitizeYogaByDay = (v) => {
  if (!isPlainObject(v)) return {};
  const out = {};
  for (const [day, list] of Object.entries(v)) {
    if (!DATE_KEY.test(day) || !Array.isArray(list)) continue;
    out[day] = list.slice(0, MAX_ENTRIES_PER_DAY).filter(isPlainObject).map((e, i) => ({
      id: cleanText(e.id, 80) || `restored-${day}-${i}`,
      poseId: cleanText(e.poseId, 60), poseName: cleanText(e.poseName, 80), timestamp: isoOrEmpty(e.timestamp),
    })).filter((e) => e.poseId);
  }
  return out;
};

// ---- checklists / flags ------------------------------------------------------------------------------------
export const sanitizeBoolMap = (keyMax = 120, maxKeys = 500) => (v) => {
  if (!isPlainObject(v)) return {};
  return Object.fromEntries(Object.entries(v).slice(0, maxKeys).filter(([k]) => k.length > 0 && k.length <= keyMax).map(([k, val]) => [k, bool(val)]));
};

export const sanitizeCompletedMeals = (v) => {
  if (!isPlainObject(v)) return {};
  const out = {};
  for (const [day, meals] of Object.entries(v)) {
    if (!/^day-\d{1,3}$/.test(day) || !isPlainObject(meals)) continue;
    out[day] = Object.fromEntries(Object.entries(meals).filter(([k]) => /^[A-Za-z]{1,24}$/.test(k)).map(([k, val]) => [k, bool(val)]));
  }
  return out;
};

export const sanitizeBool = (fallback) => (v) => (typeof v === 'boolean' ? v : fallback);
export const sanitizeTheme = (v) => (['system', 'light', 'dark'].includes(v) ? v : 'system');
export const sanitizeMealDay = (v) => clampInt(v, 1, 60, 1);

// ---- user-edited meal plan ---------------------------------------------------------------------------------
const MEAL_KEYS = ['breakfast', 'lunch', 'eveningSnack', 'dinner'];
const MAX_PLAN_BYTES = 300_000;
export const MEAL_LIMITS = { title: 80, portion: 60, description: 400 };

function cleanMeal(m, type) {
  const o = isPlainObject(m) ? m : {};
  return {
    type: cleanText(o.type, 30) || type,
    title: cleanText(o.title, MEAL_LIMITS.title),
    description: cleanText(o.description, MEAL_LIMITS.description, { multiline: true }),
    portion: cleanText(o.portion, MEAL_LIMITS.portion),
  };
}

/** Returns a safe plan, or null (which makes the app reload the bundled plan). */
export function sanitizeCustomMealPlan(v) {
  if (!isPlainObject(v) || !Array.isArray(v.days) || v.days.length < 1 || v.days.length > 60) return null;
  try { if (JSON.stringify(v).length > MAX_PLAN_BYTES) return null; } catch { return null; }
  const days = [];
  for (const d of v.days) {
    if (!isPlainObject(d)) return null;
    const day = clampInt(d.day, 1, 60, NaN);
    if (!Number.isFinite(day)) return null;
    const entry = { day, title: cleanText(d.title, 80) || `Day ${day}`, habits: Array.isArray(d.habits) ? d.habits.slice(0, 20).map((h) => cleanText(typeof h === 'string' ? h : '', 200)).filter(Boolean) : [] };
    for (const k of MEAL_KEYS) entry[k] = cleanMeal(d[k], k);
    days.push(entry);
  }
  const strList = (a, n, len) => (Array.isArray(a) ? a.slice(0, n) : []).map((x) => (typeof x === 'string' ? cleanText(x, len) : x)).filter((x) => typeof x === 'string' ? x : isPlainObject(x));
  return {
    days,
    groceryList: strList(v.groceryList, 300, 120),
    nutritionHabits: strList(v.nutritionHabits, 50, 200),
    dietaryInfo: typeof v.dietaryInfo === 'string' ? cleanText(v.dietaryInfo, 1500, { multiline: true }) : '',
    disclaimer: typeof v.disclaimer === 'string' ? cleanText(v.disclaimer, 600, { multiline: true }) : '',
  };
}
export const sanitizeMealPlanOrNull = (v) => (v === null ? null : sanitizeCustomMealPlan(v));

// ---- cycle logs & settings ---------------------------------------------------------------------------------
const FLOW_TYPES = ['none', 'light', 'medium', 'heavy'];

export function sanitizeCycleLogs(v) {
  if (!isPlainObject(v)) return {};
  const out = {};
  for (const [dateKey, raw] of Object.entries(v).slice(0, 1000)) {
    if (!DATE_KEY.test(dateKey) || !isPlainObject(raw)) continue;
    const flow = FLOW_TYPES.includes(raw.flow) ? raw.flow : 'none';
    const isPeriodStart = bool(raw.isPeriodStart);
    const isPeriodEnd = bool(raw.isPeriodEnd);
    const spotting = bool(raw.spotting);
    const notes = cleanText(raw.notes, 240, { multiline: true });
    if (!isPeriodStart && !isPeriodEnd && flow === 'none' && !spotting && !notes) continue;
    out[dateKey] = { isPeriodStart, isPeriodEnd, flow, spotting, notes };
  }
  return out;
}

export function sanitizeCycleSettings(v) {
  const o = isPlainObject(v) ? v : {};
  return {
    predictionsEnabled: typeof o.predictionsEnabled === 'boolean' ? o.predictionsEnabled : true,
  };
}

// ---- symptom tracker ---------------------------------------------------------------------------------------
const SYMPTOM_CATS = ['Physical', 'Skin', 'Hair-related', 'Energy & Fatigue', 'Digestive', 'Other'];

export function sanitizeSymptomsByDay(v) {
  if (!isPlainObject(v)) return {};
  const out = {};
  for (const [day, list] of Object.entries(v).slice(0, 1000)) {
    if (!DATE_KEY.test(day) || !Array.isArray(list)) continue;
    const clean = [];
    list.slice(0, 100).forEach((item, idx) => {
      if (!isPlainObject(item)) return;
      const name = cleanText(item.name, 60);
      if (!name) return;
      clean.push({
        id: cleanText(item.id, 60) || `sym-${day}-${idx}`,
        category: SYMPTOM_CATS.includes(item.category) ? item.category : 'Other',
        name,
        severity: clampInt(item.severity, 0, 5, 1),
        time: HHMM.test(item.time) ? item.time : '12:00',
        notes: cleanText(item.notes, 240, { multiline: true }),
      });
    });
    if (clean.length > 0) out[day] = clean;
  }
  return out;
}

export function sanitizeCustomSymptoms(v) {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 40)
    .filter(isPlainObject)
    .map((s) => ({
      name: cleanText(s.name, 50),
      category: SYMPTOM_CATS.includes(s.category) ? s.category : 'Other',
    }))
    .filter((s) => s.name);
}

// ---- mood tracker ------------------------------------------------------------------------------------------
const MOOD_TYPES = ['Happy', 'Calm', 'Neutral', 'Anxious', 'Sad', 'Irritable', 'Stressed'];

export function sanitizeMoodsByDay(v) {
  if (!isPlainObject(v)) return {};
  const out = {};
  for (const [day, list] of Object.entries(v).slice(0, 1000)) {
    if (!DATE_KEY.test(day) || !Array.isArray(list)) continue;
    const clean = [];
    list.slice(0, 100).forEach((item, idx) => {
      if (!isPlainObject(item)) return;
      const mood = MOOD_TYPES.includes(item.mood) ? item.mood : 'Neutral';
      clean.push({
        id: cleanText(item.id, 60) || `mood-${day}-${idx}`,
        mood,
        intensity: clampInt(item.intensity, 1, 5, 3),
        stress: clampInt(item.stress, 1, 5, 2),
        triggers: cleanText(item.triggers, 100),
        notes: cleanText(item.notes, 240, { multiline: true }),
        time: HHMM.test(item.time) ? item.time : '12:00',
      });
    });
    if (clean.length > 0) out[day] = clean;
  }
  return out;
}

// ---- sleep tracker -----------------------------------------------------------------------------------------
export function sanitizeSleepLogs(v) {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 1000)
    .filter(isPlainObject)
    .map((item, idx) => {
      if (!DATE_KEY.test(item.date)) return null;
      const bedtime = HHMM.test(item.bedtime) ? item.bedtime : '22:30';
      const wakeTime = HHMM.test(item.wakeTime) ? item.wakeTime : '06:30';
      const durationMinutes = clampInt(item.durationMinutes, 0, 1440, 480);
      return {
        id: cleanText(item.id, 60) || `sleep-${item.date}-${idx}`,
        date: item.date,
        bedtime,
        wakeTime,
        durationMinutes,
        quality: clampInt(item.quality, 1, 5, 3),
        awakenings: clampInt(item.awakenings, 0, 20, 0),
        source: item.source === 'device' ? 'device' : 'manual',
        notes: cleanText(item.notes, 240, { multiline: true }),
      };
    })
    .filter(Boolean);
}
