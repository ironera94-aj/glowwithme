import { Play, CheckCircle2 } from 'lucide-react';
import { YogaPoseGlyph } from './WellnessIllustrations';

export default function YogaCard({ pose, isCompletedToday, onSelect }) {
  return (
    <button type="button" className="yoga-card" onClick={() => onSelect(pose)}>
      <div className="yoga-card-thumb">
        <YogaPoseGlyph size={40} />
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
            title="Completed today"
          >
            <CheckCircle2 size={15} />
          </span>
        ) : null}
      </div>

      <div className="stack-sm" style={{ gap: 4 }}>
        <div style={{ fontWeight: 700, fontSize: '0.86rem', lineHeight: 1.28 }}>{pose.name}</div>
        <div className="row-between">
          <span className="pill-badge" style={{ fontSize: '0.65rem', padding: '2px 7px' }}>
            {pose.difficulty}
          </span>
          <span className="muted-note" style={{ fontSize: '0.7rem', color: 'var(--primary)' }}>
            {pose.steps.length} steps
          </span>
        </div>
      </div>
    </button>
  );
}
