import { useState } from 'react';
import { Lock } from 'lucide-react';
import { hasPin, isPinLockSupported, pinProblem, removePin, setPin, verifyPin } from '../utils/pinLock';

export default function AppLockSettings({ onChanged }) {
  const supported = isPinLockSupported();
  const [enabled, setEnabled] = useState(hasPin);
  const [mode, setMode] = useState('idle'); // idle | enable | change | disable
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => { setMode('idle'); setCurrent(''); setNext(''); setConfirm(''); };
  const digits = (setter) => (e) => setter(e.target.value.replace(/\D/g, '').slice(0, 8));

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setMsg('');
    try {
      if (mode !== 'enable') {
        const check = await verifyPin(current);
        if (!check.ok) { setMsg(check.lockedMs ? 'Too many attempts. Try again shortly.' : 'Current PIN is incorrect.'); return; }
      }
      if (mode === 'disable') { removePin(); setEnabled(false); onChanged?.(false); reset(); setMsg('App lock turned off.'); return; }
      const problem = pinProblem(next);
      if (problem) { setMsg(problem); return; }
      if (next !== confirm) { setMsg('The two PINs do not match.'); return; }
      await setPin(next);
      setEnabled(true); onChanged?.(true); reset(); setMsg(mode === 'enable' ? 'App lock turned on.' : 'PIN changed.');
    } catch (err) {
      setMsg(err.message || 'Could not update the app lock.');
    } finally { setBusy(false); }
  }

  const field = (id, label, value, setter) => (
    <div className="stack-sm">
      <label className="muted-note" htmlFor={id}>{label}</label>
      <input id={id} className="input-glass" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={8} value={value} onChange={digits(setter)} />
    </div>
  );

  return (
    <section className="glass-card stack-md">
      <div className="row-center"><Lock size={18} color="var(--primary)" /><h2 className="section-title">App Lock</h2></div>
      <p className="subtitle" style={{ fontSize: '0.8rem' }}>
        Ask for a PIN when the app opens and after it has been in the background for 30 seconds. This keeps casual viewers out on a shared
        or lost phone. It does not encrypt your data. The PIN is stored only as a salted hash and cannot be recovered; if you forget it you must erase the app data.
      </p>
      {!supported ? <p className="muted-note" role="status">App lock needs a secure (HTTPS) connection and is unavailable here.</p> : null}
      {msg ? <p className="muted-note" role="status">{msg}</p> : null}
      {supported && mode === 'idle' ? (
        <div className="row-center" style={{ gap: 8, flexWrap: 'wrap' }}>
          {enabled ? (
            <>
              <button type="button" className="btn-secondary" onClick={() => { setMsg(''); setMode('change'); }}>Change PIN</button>
              <button type="button" className="btn-danger-soft" onClick={() => { setMsg(''); setMode('disable'); }}>Turn off</button>
            </>
          ) : <button type="button" className="btn-primary" onClick={() => { setMsg(''); setMode('enable'); }}>Turn on App Lock</button>}
        </div>
      ) : null}
      {supported && mode !== 'idle' ? (
        <form className="stack-md" onSubmit={submit}>
          {mode !== 'enable' ? field('lock-current', 'Current PIN', current, setCurrent) : null}
          {mode !== 'disable' ? field('lock-new', 'New PIN (4–8 digits)', next, setNext) : null}
          {mode !== 'disable' ? field('lock-confirm', 'Confirm new PIN', confirm, setConfirm) : null}
          <div className="row-center" style={{ gap: 8 }}>
            <button type="submit" className="btn-primary" disabled={busy}>{mode === 'disable' ? 'Turn off' : 'Save PIN'}</button>
            <button type="button" className="btn-secondary" onClick={reset}>Cancel</button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
