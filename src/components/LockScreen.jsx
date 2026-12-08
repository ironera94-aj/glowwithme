import { useEffect, useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import { verifyPin } from '../utils/pinLock';
import { clearAllAppData } from '../utils/appData';
import { LotusMoonIllustration } from './WellnessIllustrations';

export default function LockScreen({ onUnlock }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockedMs, setLockedMs] = useState(0);
  const [confirmErase, setConfirmErase] = useState(false);

  useEffect(() => {
    if (lockedMs <= 0) return undefined;
    const t = window.setInterval(() => setLockedMs((ms) => Math.max(0, ms - 1000)), 1000);
    return () => window.clearInterval(t);
  }, [lockedMs]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy || lockedMs > 0) return;
    setBusy(true);
    const result = await verifyPin(pin);
    setBusy(false);
    setPin('');
    if (result.ok) { setError(''); onUnlock(); return; }
    if (result.lockedMs) { setLockedMs(result.lockedMs); setError('Too many attempts. Please wait.'); return; }
    setError(`Incorrect PIN. ${result.remaining} attempt${result.remaining === 1 ? '' : 's'} left before a short lockout.`);
  };

  const eraseAndRestart = () => { clearAllAppData(); window.location.reload(); };

  return (
    <div className="stack-lg fade-in-up" style={{ minHeight: 'calc(100dvh - 110px)', justifyContent: 'center', maxWidth: 360, margin: '0 auto' }}>
      <div className="stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}>
        <LotusMoonIllustration size={72} />
        <h1 className="display-title">GlowWithMe is locked</h1>
        <p className="subtitle">Enter your PIN to continue.</p>
      </div>
      <form className="glass-card stack-md" onSubmit={handleSubmit}>
        <label className="muted-note" htmlFor="unlock-pin" style={{ fontWeight: 600 }}>PIN</label>
        <input id="unlock-pin" className="input-glass" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*"
          maxLength={8} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} disabled={lockedMs > 0} autoFocus />
        {error ? <div role="alert" className="muted-note" style={{ color: 'var(--danger, #b3261e)' }}>{error}</div> : null}
        {lockedMs > 0 ? <div role="status" className="muted-note">Try again in {Math.ceil(lockedMs / 1000)} s.</div> : null}
        <button type="submit" className="btn-primary" disabled={busy || lockedMs > 0 || pin.length < 4}><Lock size={14} /> Unlock</button>
        {confirmErase ? (
          <div className="stack-sm">
            <p className="muted-note">This permanently erases all GlowWithMe data on this device, including your PIN.</p>
            <div className="row-center" style={{ gap: 8 }}>
              <button type="button" className="btn-danger-soft" onClick={eraseAndRestart}><Trash2 size={14} /> Erase everything</button>
              <button type="button" className="btn-secondary" onClick={() => setConfirmErase(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn-ghost" style={{ alignSelf: 'center' }} onClick={() => setConfirmErase(true)}>Forgot PIN?</button>
        )}
      </form>
    </div>
  );
}
