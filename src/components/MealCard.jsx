import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { MealBowlIllustration } from './WellnessIllustrations';

export default function MealCard({ meal, isCompleted, onToggle, onSaveEdit }) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(meal.title || '');
  const [portion, setPortion] = useState(meal.portion || '');
  const [description, setDescription] = useState(meal.description || '');

  const handleStartEdit = () => {
    setTitle(meal.title || '');
    setPortion(meal.portion || '');
    setDescription(meal.description || '');
    setIsEditing(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSaveEdit?.({
      ...meal,
      title: title.trim(),
      portion: portion.trim(),
      description: description.trim(),
    });
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <form className="meal-card" onSubmit={handleSave} style={{ flexDirection: 'column', gap: 10 }}>
        <div className="row-between" style={{ width: '100%' }}>
          <span
            style={{
              fontSize: '0.73rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--primary)',
            }}
          >
            Edit {meal.type}
          </span>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setIsEditing(false)}
            aria-label="Cancel editing meal"
          >
            <X size={15} />
          </button>
        </div>

        <input
          type="text"
          className="input-glass"
          placeholder="Meal name"
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <input
          type="text"
          className="input-glass"
          placeholder="Portion (e.g. 1 bowl, 200g)"
          value={portion}
          maxLength={60}
          onChange={(e) => setPortion(e.target.value)}
        />
        <textarea
          className="input-glass"
          rows={2}
          placeholder="Description or ingredients (optional)"
          value={description}
          maxLength={400}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="row-between" style={{ width: '100%' }}>
          <button type="button" className="btn-secondary" onClick={() => setIsEditing(false)}>
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            Save Meal
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className={`meal-card ${isCompleted ? 'completed' : ''}`}>
      <MealBowlIllustration variant={meal.type} size={42} />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row-between" style={{ marginBottom: 4 }}>
          <span
            style={{
              fontSize: '0.71rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--primary)',
            }}
          >
            {meal.type}
          </span>
          <div className="row-center" style={{ gap: 6 }}>
            {meal.portion ? (
              <span className="pill-badge" style={{ fontSize: '0.67rem', padding: '2px 8px' }}>
                {meal.portion}
              </span>
            ) : null}
            {onSaveEdit ? (
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: '3px 6px', fontSize: '0.72rem' }}
                onClick={handleStartEdit}
                aria-label={`Edit ${meal.type}`}
              >
                <Pencil size={13} /> Edit
              </button>
            ) : null}
          </div>
        </div>

        <div
          style={{
            fontWeight: 700,
            fontSize: '0.94rem',
            marginBottom: meal.description ? 4 : 0,
            textDecoration: isCompleted ? 'line-through' : 'none',
            opacity: isCompleted ? 0.72 : 1,
          }}
        >
          {meal.title}
        </div>

        {meal.description ? (
          <p className="subtitle" style={{ fontSize: '0.8rem' }}>
            {meal.description}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        className={`meal-check-btn ${isCompleted ? 'checked' : ''}`}
        onClick={onToggle}
        aria-pressed={isCompleted}
        aria-label={`Mark ${meal.type} as ${isCompleted ? 'incomplete' : 'completed'}`}
      >
        {isCompleted ? <Check size={15} strokeWidth={3} /> : null}
      </button>
    </div>
  );
}
