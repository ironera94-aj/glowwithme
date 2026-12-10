import { useState } from 'react';
import { ArrowRight, Sparkles, ShieldCheck, Shield, User, KeyRound } from 'lucide-react';
import { LotusMoonIllustration } from '../components/WellnessIllustrations';
import { IOSSegmentedControl } from '../components/IOSPrimitives';
import PasswordInput from '../components/PasswordInput';
import {
  ensureUserChatSession,
  registerUserAccount,
  loginUserAccount,
  resetUserAccountPassword,
  signInAdmin,
  resetAdminPassword,
} from '../utils/chatClient';
import {
  hasUserPassword,
  setUserPassword,
  verifyUserPassword,
} from '../utils/userAuth';

export default function Login({ initialProfile, onCompleteLogin, onAdminLoginSuccess }) {
  const [loginMode, setLoginMode] = useState('user');
  const [userAuthMode, setUserAuthMode] = useState(() => (hasUserPassword() ? 'login' : 'register'));

  // User login & reset state
  const [name, setName] = useState(initialProfile?.name || '');
  const [userPass, setUserPass] = useState('');
  const [age, setAge] = useState(initialProfile?.age || '');
  const [heightCm, setHeightCm] = useState(initialProfile?.heightCm || '');
  const [weightKg, setWeightKg] = useState(initialProfile?.weightKg || '');
  const [userResetMode, setUserResetMode] = useState(false);
  const [newUserPass, setNewUserPass] = useState('');
  const [confirmUserPass, setConfirmUserPass] = useState('');
  const [userError, setUserError] = useState('');
  const [userNotice, setUserNotice] = useState('');
  const [userBusy, setUserBusy] = useState(false);

  // Admin login & reset state
  const [adminName, setAdminName] = useState('admin');
  const [adminCode, setAdminCode] = useState('');
  const [adminResetMode, setAdminResetMode] = useState(false);
  const [currentAdminCode, setCurrentAdminCode] = useState('');
  const [newAdminCode, setNewAdminCode] = useState('');
  const [confirmAdminCode, setConfirmAdminCode] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminNotice, setAdminNotice] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  const userHasExistingPass = hasUserPassword();

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    setUserError('');
    setUserNotice('');
    const cleanName = name.trim();
    if (!cleanName) return;
    setUserBusy(true);

    try {
      if (userAuthMode === 'register') {
        const data = await registerUserAccount({
          username: cleanName,
          password: userPass,
          age: age ? String(age).trim() : '',
          heightCm: heightCm ? String(heightCm).trim() : '',
          weightKg: weightKg ? String(weightKg).trim() : '',
        });
        await setUserPassword(userPass);
        onCompleteLogin({
          name: data.user.displayName || cleanName,
          age: data.user.age || '',
          heightCm: data.user.heightCm || '',
          weightKg: data.user.weightKg || '',
        });
        return;
      }

      // Sign In mode: verify against backend database so mobile & desktop share the same account
      try {
        const data = await loginUserAccount({ username: cleanName, password: userPass });
        await setUserPassword(userPass);
        onCompleteLogin({
          name: data.user.displayName || cleanName,
          age: data.user.age || initialProfile?.age || '',
          heightCm: data.user.heightCm || initialProfile?.heightCm || '',
          weightKg: data.user.weightKg || initialProfile?.weightKg || '',
        });
        return;
      } catch (apiErr) {
        // Only fall back to local password check if server itself is unreachable
        if (apiErr?.status === 400 || apiErr?.status === 401 || apiErr?.status === 403) {
          throw apiErr;
        }
        if (userHasExistingPass) {
          const ok = await verifyUserPassword(userPass);
          if (!ok) {
            setUserError('Incorrect password. You can reset your password below.');
            return;
          }
          ensureUserChatSession(cleanName).catch(() => {});
          onCompleteLogin({
            name: cleanName,
            age: initialProfile?.age || '',
            heightCm: initialProfile?.heightCm || '',
            weightKg: initialProfile?.weightKg || '',
          });
          return;
        }
        throw apiErr;
      }
    } catch (err) {
      setUserError(err.message || 'Unable to sign in.');
    } finally {
      setUserBusy(false);
    }
  };

  const handleUserResetSubmit = async (e) => {
    e.preventDefault();
    setUserError('');
    setUserNotice('');
    if (newUserPass !== confirmUserPass) {
      setUserError('New passwords do not match.');
      return;
    }
    try {
      const cleanName = name.trim();
      if (cleanName) {
        await resetUserAccountPassword({ username: cleanName, newPassword: newUserPass }).catch(
          () => {}
        );
      }
      await setUserPassword(newUserPass);
      setNewUserPass('');
      setConfirmUserPass('');
      setUserPass('');
      setUserResetMode(false);
      setUserAuthMode('login');
      setUserNotice('User password reset! Sign in with your new password.');
    } catch (err) {
      setUserError(err.message || 'Could not reset password.');
    }
  };

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    setAdminError('');
    setAdminNotice('');
    setAdminBusy(true);
    try {
      const data = await signInAdmin(adminCode, adminName.trim() || 'admin');
      setAdminCode('');
      onAdminLoginSuccess?.(data.user);
    } catch (err) {
      setAdminError(err.message || 'Invalid administrator credentials.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminResetSubmit = async (e) => {
    e.preventDefault();
    setAdminError('');
    setAdminNotice('');
    if (newAdminCode !== confirmAdminCode) {
      setAdminError('New administrator passwords do not match.');
      return;
    }
    setAdminBusy(true);
    try {
      await resetAdminPassword(currentAdminCode, newAdminCode);
      setCurrentAdminCode('');
      setNewAdminCode('');
      setConfirmAdminCode('');
      setAdminCode('');
      setAdminResetMode(false);
      setAdminNotice('Administrator password updated! Sign in with your new password.');
    } catch (err) {
      setAdminError(err.message || 'Could not reset administrator password.');
    } finally {
      setAdminBusy(false);
    }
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
            Sign in as a wellness user or as a Support Center administrator.
          </p>
        </div>
      </section>

      <div className="glass-card stack-md">
        <IOSSegmentedControl
          ariaLabel="Select login role"
          value={loginMode}
          onChange={(mode) => {
            setLoginMode(mode);
            setUserError('');
            setAdminError('');
          }}
          options={[
            { value: 'user', label: 'User Login', icon: <User size={13} /> },
            { value: 'admin', label: 'Admin Login', icon: <Shield size={13} /> },
          ]}
        />

        {loginMode === 'user' && !userResetMode ? (
          <form className="stack-md" onSubmit={handleUserSubmit}>
            <IOSSegmentedControl
              ariaLabel="User sign in or register"
              value={userAuthMode}
              onChange={(mode) => {
                setUserAuthMode(mode);
                setUserError('');
                setUserNotice('');
              }}
              options={[
                { value: 'login', label: 'Sign In' },
                { value: 'register', label: 'Create Account' },
              ]}
            />

            <div className="stack-sm">
              <label className="muted-note" htmlFor="login-name" style={{ fontWeight: 600 }}>
                Unique Username
              </label>
              <input
                id="login-name"
                type="text"
                className="input-glass"
                placeholder="e.g. Amar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="stack-sm">
              <div className="row-between">
                <label className="muted-note" htmlFor="login-user-pass" style={{ fontWeight: 600 }}>
                  {userAuthMode === 'register' ? 'Create Password (min 6 chars)' : 'Password'}
                </label>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ padding: '2px 6px', fontSize: '0.73rem' }}
                  onClick={() => {
                    setUserResetMode(true);
                    setUserError('');
                    setUserNotice('');
                  }}
                >
                  <KeyRound size={12} /> Reset Password
                </button>
              </div>
              <PasswordInput
                id="login-user-pass"
                placeholder="Enter password"
                value={userPass}
                onChange={(e) => setUserPass(e.target.value)}
                required
              />
            </div>

            {userAuthMode === 'register' ? (
              <>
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
              </>
            ) : null}

            {userError ? (
              <p className="muted-note" style={{ color: 'var(--danger-text)' }}>
                {userError}
              </p>
            ) : null}
            {userNotice ? (
              <p className="muted-note" style={{ color: 'var(--accent-mint)' }}>
                {userNotice}
              </p>
            ) : null}

            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={userBusy}>
              {userBusy
                ? 'Please wait...'
                : userAuthMode === 'register'
                  ? 'Create Account & Sign In'
                  : 'User Sign In'}{' '}
              <ArrowRight size={16} />
            </button>

            <div className="row-center" style={{ justifyContent: 'center', gap: 6 }}>
              <ShieldCheck size={14} color="var(--accent-mint)" />
              <span className="muted-note">Wellness data is stored locally on your device.</span>
            </div>
          </form>
        ) : null}

        {loginMode === 'user' && userResetMode ? (
          <form className="stack-md" onSubmit={handleUserResetSubmit}>
            <div className="row-between">
              <h2 className="section-title">Reset User Password</h2>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setUserResetMode(false);
                  setUserError('');
                }}
              >
                Back to Login
              </button>
            </div>
            <PasswordInput
              placeholder="New password (min 6 characters)"
              value={newUserPass}
              onChange={(e) => setNewUserPass(e.target.value)}
              required
            />
            <PasswordInput
              placeholder="Confirm new password"
              value={confirmUserPass}
              onChange={(e) => setConfirmUserPass(e.target.value)}
              required
            />
            {userError ? (
              <p className="muted-note" style={{ color: 'var(--danger-text)' }}>
                {userError}
              </p>
            ) : null}
            <button type="submit" className="btn-primary" style={{ width: '100%' }}>
              Save New User Password
            </button>
          </form>
        ) : null}

        {loginMode === 'admin' && !adminResetMode ? (
          <form className="stack-md" onSubmit={handleAdminSubmit}>
            <div className="stack-sm">
              <label className="muted-note" htmlFor="login-admin-name" style={{ fontWeight: 600 }}>
                Administrator Name
              </label>
              <input
                id="login-admin-name"
                type="text"
                className="input-glass"
                placeholder="admin"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                required
              />
            </div>

            <div className="stack-sm">
              <div className="row-between">
                <label className="muted-note" htmlFor="login-admin-code" style={{ fontWeight: 600 }}>
                  Administrator Password / Access Code
                </label>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ padding: '2px 6px', fontSize: '0.73rem' }}
                  onClick={() => {
                    setAdminResetMode(true);
                    setAdminError('');
                    setAdminNotice('');
                  }}
                >
                  <KeyRound size={12} /> Reset Password
                </button>
              </div>
              <PasswordInput
                id="login-admin-code"
                placeholder="Enter administrator password"
                value={adminCode}
                onChange={(e) => setAdminCode(e.target.value)}
                required
              />
            </div>

            {adminError ? (
              <p className="muted-note" style={{ color: 'var(--danger-text)' }}>
                {adminError}
              </p>
            ) : null}
            {adminNotice ? (
              <p className="muted-note" style={{ color: 'var(--accent-mint)' }}>
                {adminNotice}
              </p>
            ) : null}

            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={adminBusy}>
              {adminBusy ? 'Signing In...' : 'Admin Sign In & Open Support Center'}{' '}
              <ArrowRight size={16} />
            </button>

            <div className="row-center" style={{ justifyContent: 'center', gap: 6 }}>
              <Shield size={14} color="var(--champagne)" />
              <span className="muted-note">
                Verified by the Support Center backend and sets Admin status Online.
              </span>
            </div>
          </form>
        ) : null}

        {loginMode === 'admin' && adminResetMode ? (
          <form className="stack-md" onSubmit={handleAdminResetSubmit}>
            <div className="row-between">
              <h2 className="section-title">Reset Admin Password</h2>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setAdminResetMode(false);
                  setAdminError('');
                }}
              >
                Back to Login
              </button>
            </div>
            <PasswordInput
              placeholder="Current administrator password / access code"
              value={currentAdminCode}
              onChange={(e) => setCurrentAdminCode(e.target.value)}
              required
            />
            <PasswordInput
              placeholder="New password (6–64 characters)"
              value={newAdminCode}
              onChange={(e) => setNewAdminCode(e.target.value)}
              required
            />
            <PasswordInput
              placeholder="Confirm new password"
              value={confirmAdminCode}
              onChange={(e) => setConfirmAdminCode(e.target.value)}
              required
            />
            {adminError ? (
              <p className="muted-note" style={{ color: 'var(--danger-text)' }}>
                {adminError}
              </p>
            ) : null}
            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={adminBusy}>
              {adminBusy ? 'Updating...' : 'Save New Admin Password'}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
