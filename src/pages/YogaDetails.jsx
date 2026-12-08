import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  ShieldAlert,
  Wind,
  Sparkles,
} from 'lucide-react';
import VideoPlayer from '../components/VideoPlayer';
import StepInstruction from '../components/StepInstruction';
import { CircularProgress } from '../components/ProgressCard';
import IOSModal from '../components/IOSModal';

export default function YogaDetails({
  pose,
  isCompletedToday,
  onBack,
  onMarkCompleted,
}) {
  const duration = pose.practiceDurationSeconds || 60;
  const [secondsLeft, setSecondsLeft] = useState(duration);
  const [isRunning, setIsRunning] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const elapsed = duration - secondsLeft;
  const formattedTime = `0:${String(secondsLeft).padStart(2, '0')}`;

  return (
    <div className="stack-lg fade-in-up">
      <div className="row-between">
        <button type="button" className="btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Back to Studio
        </button>
        <span className="pill-badge">{pose.difficulty}</span>
      </div>

      <VideoPlayer
        src={pose.videoPath}
        title={pose.name}
        durationLabel={pose.videoDurationLabel}
      />

      <section className="glass-card stack-sm">
        <span className="muted-note" style={{ fontWeight: 600 }}>
          {pose.category} • {pose.sanskritName}
        </span>
        <h1 className="display-title">{pose.name}</h1>
        <p className="subtitle">{pose.description}</p>
      </section>

      {/* 60-Second Practice Timer */}
      <section className="glass-card stack-md">
        <div className="row-between">
          <div>
            <h2 className="section-title">60-Second Practice Timer</h2>
            <p className="muted-note">
              Independent timer for longer practice while the ~10s video replays
            </p>
          </div>
          <CircularProgress
            value={elapsed}
            max={duration}
            size={74}
            strokeWidth={6}
            label={formattedTime}
            sublabel={secondsLeft === 0 ? 'Done' : 'left'}
            accentStart="var(--section-yoga)"
            accentEnd="var(--champagne)"
          />
        </div>

        <div className="row-center" style={{ flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setIsRunning((prev) => !prev)}
          >
            {isRunning ? (
              <>
                <Pause size={15} /> Pause
              </>
            ) : (
              <>
                <Play size={15} /> {secondsLeft === 0 ? 'Start Again' : 'Start Timer'}
              </>
            )}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(duration);
            }}
          >
            <RotateCcw size={14} /> Restart
          </button>

          <button
            type="button"
            className={isCompletedToday ? 'btn-secondary' : 'btn-primary'}
            onClick={() => {
              onMarkCompleted(pose);
              setJustCompleted(true);
            }}
          >
            <CheckCircle2 size={15} />
            {isCompletedToday ? 'Completed Today (Log Again)' : 'Mark as Completed'}
          </button>
        </div>

        {justCompleted ? (
          <div
            className="history-item fade-in-up"
            style={{
              borderColor: 'var(--accent-mint)',
              background: 'var(--champagne-soft)',
            }}
          >
            <div>
              <strong style={{ color: 'var(--text-primary)' }}>Session Completed</strong>
              <div className="muted-note">
                Logged {pose.shortName || pose.name} to your daily activity history.
              </div>
            </div>
            <button type="button" className="btn-secondary" onClick={onBack}>
              Done
            </button>
          </div>
        ) : null}
      </section>

      {/* Step-by-step instructions */}
      <section className="stack-sm">
        <h2 className="section-title" style={{ paddingLeft: 4 }}>
          Step-by-Step Guidance
        </h2>
        <StepInstruction key={pose.id} steps={pose.steps} />
      </section>

      {/* Benefits & Guidance */}
      <section className="glass-card stack-md">
        <div>
          <div className="row-center" style={{ marginBottom: 6 }}>
            <Sparkles size={16} color="var(--section-yoga)" />
            <h3 className="section-title">Wellness Benefits</h3>
          </div>
          <ul style={{ paddingLeft: 18 }} className="stack-sm">
            {pose.benefits.map((b, idx) => (
              <li key={idx} className="subtitle" style={{ fontSize: '0.83rem' }}>
                {b}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="row-center" style={{ marginBottom: 4 }}>
            <Wind size={16} color="var(--accent-sky)" />
            <h3 className="section-title">Breathing Guidance</h3>
          </div>
          <p className="subtitle" style={{ fontSize: '0.83rem' }}>
            {pose.breathingGuidance}
          </p>
        </div>

        <div>
          <h3 className="section-title" style={{ marginBottom: 4 }}>
            Beginner-Friendly Tip
          </h3>
          <p className="subtitle" style={{ fontSize: '0.83rem' }}>
            {pose.beginnerTip}
          </p>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 14,
            background: 'var(--danger-bg)',
            border: '1px solid var(--danger-border)',
          }}
        >
          <div className="row-center" style={{ marginBottom: 4 }}>
            <ShieldAlert size={16} color="var(--danger-text)" />
            <h3 className="section-title" style={{ fontSize: '0.9rem' }}>
              Safety Precautions
            </h3>
          </div>
          <p className="subtitle" style={{ fontSize: '0.8rem' }}>
            {pose.safetyPrecautions}
          </p>
        </div>
      </section>

      <IOSModal
        open={justCompleted}
        onClose={() => setJustCompleted(false)}
        title="Session Completed"
      >
        <div className="stack-md">
          <p className="subtitle">
            Wonderful work! <strong>{pose.name}</strong> has been logged to your daily activity
            history.
          </p>
          <div className="row-between">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setJustCompleted(false)}
            >
              Stay Here
            </button>
            <button type="button" className="btn-primary" onClick={onBack}>
              Back to Yoga Studio
            </button>
          </div>
        </div>
      </IOSModal>
    </div>
  );
}
