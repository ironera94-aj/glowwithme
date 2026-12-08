import { useState } from 'react';
import { Utensils, ShoppingBag, Sparkles, AlertCircle, Check } from 'lucide-react';
import MealCard from '../components/MealCard';
import { CircularProgress } from '../components/ProgressCard';

export default function Meals({
  mealPlan,
  mealPlanError,
  selectedDay,
  onSelectDay,
  completedMeals,
  onToggleMeal,
  onEditMeal,
  checkedGroceries,
  onToggleGrocery,
  checkedHabits,
  onToggleHabit,
}) {
  const [subTab, setSubTab] = useState('meals');

  if (!mealPlan) {
    return (
      <div className="stack-lg fade-in-up">
        <div className="glass-card stack-md">
          <div className="row-center">
            <AlertCircle size={20} color="var(--primary)" />
            <h1 className="section-title">30-Day PCOS Meal Planner</h1>
          </div>
          <p className="subtitle">
            {mealPlanError || 'Loading stored meal plan from data/meal_plan_30day.json...'}
          </p>
        </div>
      </div>
    );
  }

  const days = mealPlan.days || [];
  const activeDay = days.find((d) => d.day === selectedDay) || days[0];
  const dayKey = `day-${activeDay.day}`;
  const dayCompleted = completedMeals[dayKey] || {};

  const mealEntries = [
    { key: 'breakfast', data: activeDay.breakfast },
    { key: 'lunch', data: activeDay.lunch },
    { key: 'eveningSnack', data: activeDay.eveningSnack },
    { key: 'dinner', data: activeDay.dinner },
  ];

  const completedCount = mealEntries.filter((m) => Boolean(dayCompleted[m.key])).length;
  const habitsList =
    activeDay.habits?.length > 0 ? activeDay.habits : mealPlan.nutritionHabits || [];

  return (
    <div className="stack-lg fade-in-up">
      {/* Header + Daily Completion */}
      <section className="glass-card stack-md">
        <div className="row-between">
          <div>
            <span className="pill-badge">30-Day Planner</span>
            <h1 className="display-title" style={{ marginTop: 6 }}>
              PCOS Meal Plan
            </h1>
          </div>
          <CircularProgress
            value={completedCount}
            max={4}
            size={70}
            strokeWidth={6}
            label={`${completedCount}/4`}
            sublabel="meals"
            accentStart="var(--section-nutrition)"
            accentEnd="var(--champagne)"
          />
        </div>

        {/* 30-day horizontal selector */}
        <div className="day-strip" role="tablist" aria-label="30-day meal calendar">
          {days.map((d) => {
            const dKey = `day-${d.day}`;
            const dDone = Object.values(completedMeals[dKey] || {}).filter(Boolean).length;
            return (
              <button
                key={d.day}
                type="button"
                role="tab"
                aria-selected={d.day === activeDay.day}
                className={`day-chip ${d.day === activeDay.day ? 'active' : ''}`}
                onClick={() => onSelectDay(d.day)}
              >
                <span>Day {d.day}</span>
                {dDone > 0 ? <span className="day-chip-dot" title={`${dDone}/4 done`} /> : null}
              </button>
            );
          })}
        </div>

        {/* Sub-tabs: Meals / Grocery / Habits */}
        <div className="tabs-pill-bar">
          <button
            type="button"
            className={`tab-pill ${subTab === 'meals' ? 'active' : ''}`}
            onClick={() => setSubTab('meals')}
          >
            <Utensils size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Day {activeDay.day}
          </button>
          <button
            type="button"
            className={`tab-pill ${subTab === 'grocery' ? 'active' : ''}`}
            onClick={() => setSubTab('grocery')}
          >
            <ShoppingBag size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Groceries
          </button>
          <button
            type="button"
            className={`tab-pill ${subTab === 'habits' ? 'active' : ''}`}
            onClick={() => setSubTab('habits')}
          >
            <Sparkles size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Habits
          </button>
        </div>
      </section>

      {subTab === 'meals' ? (
        <section className="stack-sm">
          {mealEntries.map((item) => (
            <MealCard
              key={`${dayKey}-${item.key}`}
              meal={item.data}
              isCompleted={Boolean(dayCompleted[item.key])}
              onToggle={() => onToggleMeal(dayKey, item.key)}
              onSaveEdit={(updated) => onEditMeal(activeDay.day, item.key, updated)}
            />
          ))}
        </section>
      ) : null}

      {subTab === 'grocery' ? (
        <section className="glass-card stack-sm">
          <h2 className="section-title">Grocery Checklist</h2>
          {mealPlan.groceryList?.length > 0 ? (
            mealPlan.groceryList.map((item, idx) => {
              const label = typeof item === 'string' ? item : item.name || item.item || '';
              const isChecked = Boolean(checkedGroceries[label]);
              return (
                <button
                  key={`${label}-${idx}`}
                  type="button"
                  className="history-item"
                  onClick={() => onToggleGrocery(label)}
                  style={{ width: '100%', textAlign: 'left' }}
                >
                  <span style={{ textDecoration: isChecked ? 'line-through' : 'none' }}>
                    {label}
                  </span>
                  <span className={`meal-check-btn ${isChecked ? 'checked' : ''}`}>
                    {isChecked ? <Check size={13} strokeWidth={3} /> : null}
                  </span>
                </button>
              );
            })
          ) : (
            <p className="muted-note">No grocery items listed in the meal plan.</p>
          )}
        </section>
      ) : null}

      {subTab === 'habits' ? (
        <section className="glass-card stack-sm">
          <h2 className="section-title">Daily Nutrition Habits</h2>
          {habitsList.length > 0 ? (
            habitsList.map((habit, idx) => {
              const label = typeof habit === 'string' ? habit : habit.title || habit.habit || '';
              const habitId = `${dayKey}-${label}`;
              const isChecked = Boolean(checkedHabits[habitId]);
              return (
                <button
                  key={`${habitId}-${idx}`}
                  type="button"
                  className="history-item"
                  onClick={() => onToggleHabit(habitId)}
                  style={{ width: '100%', textAlign: 'left' }}
                >
                  <span style={{ textDecoration: isChecked ? 'line-through' : 'none' }}>
                    {label}
                  </span>
                  <span className={`meal-check-btn ${isChecked ? 'checked' : ''}`}>
                    {isChecked ? <Check size={13} strokeWidth={3} /> : null}
                  </span>
                </button>
              );
            })
          ) : (
            <p className="muted-note">No daily nutrition habits listed in the meal plan.</p>
          )}
        </section>
      ) : null}

      {/* Dietary Information & Disclaimer */}
      <section className="glass-card glass-card-tight stack-sm">
        {mealPlan.dietaryInfo ? (
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: 3 }}>
              Dietary Information
            </div>
            <p className="muted-note">{mealPlan.dietaryInfo}</p>
          </div>
        ) : null}
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: 3 }}>Disclaimer</div>
          <p className="muted-note">{mealPlan.disclaimer}</p>
        </div>
      </section>
    </div>
  );
}
