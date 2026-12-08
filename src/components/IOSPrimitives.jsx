export function IOSGlassCard({ children, className = '', tight = false, gradient = false, ...props }) {
  const classes = [
    gradient ? 'gradient-card' : 'glass-card',
    tight ? 'glass-card-tight' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  );
}

export function IOSProgressBar({ value = 0, max = 100, color = 'var(--primary)', label }) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  return (
    <div
      className="tracker-mini-bar"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || `${pct}% complete`}
    >
      <div
        className="tracker-mini-fill"
        style={{
          width: `${pct}%`,
          background: `linear-gradient(90deg, ${color}, var(--champagne))`,
        }}
      />
    </div>
  );
}

export function IOSSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle-switch ${checked ? 'on' : ''}`}
      onClick={() => onChange?.(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  );
}

export function IOSSegmentedControl({ options = [], value, onChange, ariaLabel = 'Options' }) {
  return (
    <div
      className="tabs-pill-bar"
      role="tablist"
      aria-label={ariaLabel}
      style={{ gridTemplateColumns: `repeat(${Math.max(1, options.length)}, 1fr)` }}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`tab-pill ${isActive ? 'active' : ''}`}
            onClick={() => onChange?.(opt.value)}
          >
            {opt.icon ? (
              <span style={{ marginRight: 5, verticalAlign: 'middle', display: 'inline-flex' }}>
                {opt.icon}
              </span>
            ) : null}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
