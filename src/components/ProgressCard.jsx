import { useId } from 'react';

export function IOSProgressRing({
  value = 0,
  max = 100,
  size = 76,
  strokeWidth = 7,
  label = '',
  sublabel = '',
  accentStart = 'var(--primary)',
  accentEnd = 'var(--champagne)',
}) {
  const gradientId = useId();
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accentStart} />
            <stop offset="100%" stopColor={accentEnd} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-tertiary)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.45s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="ring-center">
        <span style={{ fontSize: size >= 84 ? '0.98rem' : '0.82rem', lineHeight: 1.1 }}>
          {label || `${Math.round(pct)}%`}
        </span>
        {sublabel ? (
          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export const CircularProgress = IOSProgressRing;

export default function ProgressCard({
  title,
  value,
  max,
  displayValue,
  unit,
  accentStart,
  accentEnd,
  onClick,
}) {
  return (
    <button
      type="button"
      className="ring-card"
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <CircularProgress
        value={value}
        max={max}
        size={68}
        strokeWidth={6}
        label={displayValue}
        sublabel={unit}
        accentStart={accentStart}
        accentEnd={accentEnd}
      />
      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)' }}>
        {title}
      </span>
    </button>
  );
}
