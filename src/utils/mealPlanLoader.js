const MEAL_PLAN_URL = `${import.meta.env.BASE_URL}data/meal_plan_30day.json`;

function normalizeMealItem(rawMeal, fallbackType) {
  if (!rawMeal) {
    return {
      type: fallbackType,
      title: 'Not specified in plan',
      description: '',
      portion: '',
    };
  }
  if (typeof rawMeal === 'string') {
    return {
      type: fallbackType,
      title: rawMeal,
      description: '',
      portion: '',
    };
  }
  return {
    type: fallbackType,
    title: rawMeal.name || rawMeal.title || rawMeal.meal || fallbackType,
    description: rawMeal.description || rawMeal.details || rawMeal.notes || '',
    portion: rawMeal.portion || rawMeal.serving || rawMeal.quantity || '',
  };
}

function normalizeDayEntry(entry, index) {
  const dayNum = Number(entry.day || entry.dayNumber || index + 1);
  const mealsObj = entry.meals && typeof entry.meals === 'object' ? entry.meals : entry;

  return {
    day: dayNum,
    title: entry.title || entry.theme || `Day ${dayNum}`,
    breakfast: normalizeMealItem(mealsObj.breakfast || mealsObj.Breakfast, 'Breakfast'),
    lunch: normalizeMealItem(mealsObj.lunch || mealsObj.Lunch, 'Lunch'),
    eveningSnack: normalizeMealItem(
      mealsObj.evening_snack || mealsObj.eveningSnack || mealsObj.snack || mealsObj['Evening Snack'],
      'Evening Snack'
    ),
    dinner: normalizeMealItem(mealsObj.dinner || mealsObj.Dinner, 'Dinner'),
    habits: Array.isArray(entry.habits || entry.nutrition_habits)
      ? entry.habits || entry.nutrition_habits
      : [],
  };
}

/**
 * Validates and normalizes an uploaded or fetched 30-day PCOS meal plan JSON.
 */
export function parseAndNormalizeMealPlan(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Meal plan JSON must be a valid JSON object or array.');
  }

  let rawDays = [];
  if (Array.isArray(raw)) {
    rawDays = raw;
  } else if (Array.isArray(raw.days)) {
    rawDays = raw.days;
  } else if (Array.isArray(raw.meal_plan)) {
    rawDays = raw.meal_plan;
  } else if (raw.days && typeof raw.days === 'object') {
    rawDays = Object.entries(raw.days).map(([k, v]) => ({
      day: Number(k.replace(/\D+/g, '')) || 1,
      ...v,
    }));
  } else {
    const dayKeys = Object.keys(raw).filter((k) => /^day_?\d+$/i.test(k) || /^\d+$/.test(k));
    if (dayKeys.length > 0) {
      rawDays = dayKeys
        .sort((a, b) => Number(a.replace(/\D+/g, '')) - Number(b.replace(/\D+/g, '')))
        .map((k) => ({
          day: Number(k.replace(/\D+/g, '')),
          ...raw[k],
        }));
    }
  }

  if (rawDays.length === 0) {
    throw new Error('Could not find day entries in meal_plan_30day.json.');
  }

  const days = rawDays.map((entry, idx) => normalizeDayEntry(entry, idx));

  const groceryList = Array.isArray(raw.grocery_list || raw.groceryList || raw.groceries)
    ? raw.grocery_list || raw.groceryList || raw.groceries
    : [];

  const nutritionHabits = Array.isArray(
    raw.daily_nutrition_habits || raw.nutrition_habits || raw.habits
  )
    ? raw.daily_nutrition_habits || raw.nutrition_habits || raw.habits
    : [];

  const dietaryInfo =
    raw.dietary_information || raw.dietaryInfo || raw.dietary_notes || raw.notes || '';

  const disclaimer =
    raw.disclaimer ||
    'Nutritional information is for general wellness support and is not a substitute for personalized medical or dietetic advice.';

  return {
    days,
    groceryList,
    nutritionHabits,
    dietaryInfo,
    disclaimer,
  };
}

export async function fetchMealPlanFromPublic() {
  const response = await fetch(MEAL_PLAN_URL, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: data/meal_plan_30day.json not found.`);
  }
  const text = await response.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('data/meal_plan_30day.json contains invalid JSON.');
  }
  return parseAndNormalizeMealPlan(parsed);
}
