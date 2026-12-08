import { useState } from 'react';
import { ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';
import { LotusMoonIllustration } from '../components/WellnessIllustrations';

export default function Login({ initialProfile, onCompleteLogin, onSkipGuest }) {
  const [name, setName] = useState(initialProfile?.name || '');
  const [age, setAge] = useState(initialProfile?.age || '');
  const [heightCm, setHeightCm] = useState(initialProfile?.heightCm || '');
  const [weightKg, setWeightKg] = useState(initialProfile?.weightKg || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    onCompleteLogin({
      name: name.trim(),
      age: age ? String(age).trim() : '',
      heightCm: heightCm ? String(heightCm).trim() : '',
      weightKg: weightKg ? String(weightKg).trim() : '',
    });
  };

  return (
    <div
      className="stack-lg fade-in-up"
      style={{
        minHeight: 'calc(100dvh - 110px)',
        justifyContent: 'center',
        maxWidth: 460,
        margin: '0 auto',
      }}
    >
      <section className="hero-wellness-card" style={{ textAlign: 'center' }}>
        <div className="hero-orb-1 float-gentle" />
        <div className="hero-orb-2" />
        <div className="stack-sm" style={{ alignItems: 'center', position: 'relative', zIndex: 1 }}>
          <LotusMoonIllustration size={84} />
          <span className="pill-badge">
            <Sparkles size={12} /> Bloom into balance.
          </span>
          <h1 className="display-title" style={{ marginTop: 4 }}>
            Welcome to GlowWithMe
          </h1>
          <p className="subtitle" style={{ maxWidth: 320 }}>
            Personalize your space with your local profile. Everything stays privately on your
            device.
          </p>
        </div>
      </section>

      <form className="glass-card stack-md" onSubmit={handleSubmit}>
        <div className="stack-sm">
          <label className="muted-note" htmlFor="login-name" style={{ fontWeight: 600 }}>
            Your Name
          </label>
          <input
            id="login-name"
            type="text"
            className="input-glass"
            placeholder="e.g. Ananya"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="quick-actions-row">
          <div className="stack-sm">
            <label className="muted-note" htmlFor="login-age" style={{ fontWeight: 600 }}>
              Age (optional)
            </label>
            <input
              id="login-age"
              type="number"
              min="13"
              max="110"
              className="input-glass"
              placeholder="Years"
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />
          </div>

          <div className="stack-sm">
            <label className="muted-note" htmlFor="login-height" style={{ fontWeight: 600 }}>
              Height in cm (optional)
            </label>
            <input
              id="login-height"
              type="number"
              min="80"
              max="250"
              className="input-glass"
              placeholder="e.g. 162"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
            />
          </div>
        </div>

        <div className="stack-sm">
          <label className="muted-note" htmlFor="login-weight" style={{ fontWeight: 600 }}>
            Weight in kg (optional)
          </label>
          <input
            id="login-weight"
            type="number"
            min="25"
            max="250"
            step="0.1"
            className="input-glass"
            placeholder="e.g. 60"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary" style={{ width: '100%' }}>
          Continue to GlowWithMe <ArrowRight size={16} />
        </button>

        <button
          type="button"
          className="btn-ghost"
          style={{ alignSelf: 'center' }}
          onClick={onSkipGuest}
        >
          Continue as Guest without entering details
        </button>

        <div className="row-center" style={{ justifyContent: 'center', gap: 6 }}>
          <ShieldCheck size={14} color="var(--accent-mint)" />
          <span className="muted-note">Stored locally in your browser. No account required.</span>
        </div>
      </form>
    </div>
  );
}
