export function LotusMoonIllustration({ size = 76 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="44" fill="var(--champagne-soft)" fillOpacity="0.45" />
      <path
        d="M59 22C51.5 24 46 30.8 46 39C46 47.2 51.5 54 59 56C50.5 58 41 53.5 37.5 45.2C34 36.9 37.5 27.2 45.5 23.2C49.8 21 54.6 20.8 59 22Z"
        fill="var(--champagne)"
        fillOpacity="0.92"
      />
      <path
        d="M48 39C42 46 39 54 48 68C57 54 54 46 48 39Z"
        fill="var(--surface-solid)"
        fillOpacity="0.95"
      />
      <path
        d="M48 68C37 64 31 56 32 46C39 49 44 57 48 68Z"
        fill="var(--primary-light)"
        fillOpacity="0.82"
      />
      <path
        d="M48 68C59 64 65 56 64 46C57 49 52 57 48 68Z"
        fill="var(--primary)"
        fillOpacity="0.78"
      />
      <circle cx="67" cy="29" r="2.5" fill="var(--primary)" />
      <circle cx="28" cy="34" r="2" fill="var(--champagne)" />
    </svg>
  );
}

export function BrandLogoMark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="var(--champagne-soft)" />
      <path
        d="M16 7C13 11 11.5 15 16 23C20.5 15 19 11 16 7Z"
        fill="var(--primary)"
      />
      <path
        d="M16 23C10.5 21 7.5 17 8 12C11.5 13.5 14 17.5 16 23Z"
        fill="var(--primary-light)"
      />
      <path
        d="M16 23C21.5 21 24.5 17 24 12C20.5 13.5 18 17.5 16 23Z"
        fill="var(--champagne)"
      />
    </svg>
  );
}

export function WaterGlassIllustration({ size = 38 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M14 10H34L31 38C30.8 39.7 29.4 41 27.7 41H20.3C18.6 41 17.2 39.7 17 38L14 10Z"
        fill="var(--surface)"
        stroke="var(--champagne)"
        strokeWidth="1.8"
      />
      <path
        d="M16.2 23C19.5 21.5 22.5 24.5 25.5 23C28 21.8 30 22.4 31.8 23.2L30.5 37.5C30.4 38.6 29.5 39.4 28.4 39.4H19.6C18.5 39.4 17.6 38.6 17.5 37.5L16.2 23Z"
        fill="var(--accent-sky)"
        fillOpacity="0.72"
      />
      <circle cx="22" cy="31" r="1.4" fill="var(--surface-solid)" fillOpacity="0.8" />
      <circle cx="26.5" cy="28" r="1.1" fill="var(--surface-solid)" fillOpacity="0.8" />
    </svg>
  );
}

export function YogaPoseGlyph({ size = 40 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="24" cy="11" r="4.5" fill="var(--primary)" fillOpacity="0.9" />
      <path
        d="M24 17C19.5 17 16 21 15 26L10 31C9 32 9.8 34 11.4 34H19L24 28L29 34H36.6C38.2 34 39 32 38 31L33 26C32 21 28.5 17 24 17Z"
        fill="var(--primary-light)"
        fillOpacity="0.85"
      />
      <path
        d="M14 36H34"
        stroke="var(--champagne)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MealBowlIllustration({ variant = 'Breakfast', size = 44 }) {
  const palette = {
    Breakfast: { primary: 'var(--primary)', secondary: 'var(--bg-secondary)', accent: 'var(--champagne)' },
    Lunch: { primary: 'var(--accent-mint)', secondary: 'var(--bg-tertiary)', accent: 'var(--primary-light)' },
    'Evening Snack': { primary: 'var(--primary-light)', secondary: 'var(--champagne-soft)', accent: 'var(--primary)' },
    Dinner: { primary: 'var(--primary)', secondary: 'var(--champagne-soft)', accent: 'var(--primary-light)' },
  }[variant] || { primary: 'var(--primary)', secondary: 'var(--bg-secondary)', accent: 'var(--champagne)' };

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill={palette.secondary} />
      <path
        d="M11 25C11 32.2 16.8 37.5 24 37.5C31.2 37.5 37 32.2 37 25H11Z"
        fill={palette.primary}
        fillOpacity="0.88"
      />
      <circle cx="19" cy="21" r="3.5" fill={palette.accent} fillOpacity="0.9" />
      <circle cx="26" cy="19.5" r="4" fill="var(--surface-solid)" fillOpacity="0.92" />
      <circle cx="30" cy="22" r="2.8" fill={palette.primary} fillOpacity="0.55" />
      <path
        d="M17 39.5H31"
        stroke={palette.primary}
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.5"
      />
    </svg>
  );
}
