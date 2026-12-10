import { useEffect, useRef, useState } from 'react';
import { Play, CheckCircle2 } from 'lucide-react';
import { YogaPoseGlyph } from './WellnessIllustrations';

export default function YogaCard({ pose, isCompletedToday, onSelect }) {
  const cardRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <button ref={cardRef} type="button" className="yoga-card" onClick={() => onSelect(pose)}>
      <div className="yoga-card-thumb">
        <YogaPoseGlyph size={40} />
        {isVisible ? (
          <video
            className="yoga-card-video-thumb"
            src={`${pose.videoPath}#t=0.5`}
            muted
            playsInline
            preload="metadata"
            aria-hidden="true"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : null}
        <span
          className="pill-badge"
          style={{
            position: 'absolute',
            bottom: 7,
            right: 7,
            padding: '3px 8px',
            fontSize: '0.63rem',
            background: 'var(--surface)',
            zIndex: 2,
          }}
        >
          <Play size={10} fill="currentColor" /> ~10s
        </span>
        {isCompletedToday ? (
          <span
            style={{
              position: 'absolute',
              top: 7,
              left: 7,
              color: '#FFFFFF',
              background: 'var(--accent-mint)',
              borderRadius: '50%',
              padding: 2,
              display: 'inline-flex',
              zIndex: 2,
            }}
            aria-label="Completed today"
          >
            <CheckCircle2 size={14} />
          </span>
        ) : null}
      </div>

      <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.25 }}>{pose.name}</div>
      <div className="row-between">
        <span className="muted-note">{pose.category}</span>
        <span className="pill-badge" style={{ fontSize: '0.64rem', padding: '2px 7px' }}>
          {pose.difficulty}
        </span>
      </div>
    </button>
  );
}
