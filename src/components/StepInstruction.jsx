import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function StepInstruction({ steps = [] }) {
  const [currentStep, setCurrentStep] = useState(0);

  if (!steps.length) {
    return null;
  }

  const total = steps.length;
  const safeIndex = Math.min(currentStep, total - 1);

  return (
    <div className="step-card">
      <div className="row-between">
        <span className="pill-badge">
          Step {safeIndex + 1} of {total}
        </span>
        <span className="muted-note">One step at a time</span>
      </div>

      <div className="step-progress-dots" aria-label={`Step ${safeIndex + 1} of ${total}`}>
        {steps.map((_, idx) => (
          <div key={idx} className={`step-progress-seg ${idx <= safeIndex ? 'done' : ''}`} />
        ))}
      </div>

      <p
        style={{
          fontSize: '0.96rem',
          fontWeight: 600,
          lineHeight: 1.5,
          minHeight: 54,
          color: 'var(--text-primary)',
        }}
      >
        {steps[safeIndex]}
      </p>

      <div className="row-between" style={{ marginTop: 14 }}>
        <button
          type="button"
          className="btn-secondary"
          disabled={safeIndex === 0}
          onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
          style={{ opacity: safeIndex === 0 ? 0.45 : 1 }}
        >
          <ChevronLeft size={16} /> Previous
        </button>

        <button
          type="button"
          className="btn-primary"
          disabled={safeIndex === total - 1}
          onClick={() => setCurrentStep((prev) => Math.min(total - 1, prev + 1))}
        >
          Next Step <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
