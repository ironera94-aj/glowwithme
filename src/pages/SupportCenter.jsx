import { useState, useEffect, useCallback } from 'react';
import { Headset, Sparkles, Shield, ArrowRight, Wifi } from 'lucide-react';
import { IOSGlassCard } from '../components/IOSPrimitives';
import {
  apiFetch,
  ensureUserChatSession,
  signInAdmin,
  getApiBaseUrl,
  setApiBaseUrl,
  clearChatSessionTokens,
} from '../utils/chatClient';

export default function SupportCenter({
  profileName,
  onOpenHumanChat,
  onOpenBloomAI,
  onOpenAdminPortal,
}) {
  const [status, setStatus] = useState({
    adminAvailability: 'offline',
    ai: { available: false, model: 'gemini-3.5-flash-lite' },
    loading: true,
    serverReachable: true,
  });
  const [openConversation, setOpenConversation] = useState(null);
  const [showAdminPanel, setShowAdminPanel] = useState(true);
  const [adminName, setAdminName] = useState('Support Administrator');
  const [adminCode, setAdminCode] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(() => getApiBaseUrl());
  const [showServerConfig, setShowServerConfig] = useState(false);

  const checkServerAndSession = useCallback(async () => {
    setStatus((prev) => ({ ...prev, loading: true }));
    try {
      const s = await apiFetch('/api/support/status');
      setStatus({ ...s, loading: false, serverReachable: true });

      const token = await ensureUserChatSession(profileName || 'Wellness Guest');
      const list = await apiFetch('/api/support/conversations', { token });
      const open = (list.conversations || []).find((c) => c.status !== 'closed') || null;
      setOpenConversation(open);
    } catch {
      setStatus((prev) => ({ ...prev, loading: false, serverReachable: false }));
    }
  }, [profileName]);

  const handleSaveServerUrl = async (e) => {
    e.preventDefault();
    setApiBaseUrl(serverUrlInput);
    clearChatSessionTokens();
    setOpenConversation(null);
    await checkServerAndSession();
  };

  const handleInlineAdminLogin = async (e) => {
    e.preventDefault();
    setAdminError('');
    setAdminBusy(true);
    try {
      await signInAdmin(adminCode, adminName.trim() || 'Support Administrator');
      setAdminCode('');
      setStatus((prev) => ({ ...prev, adminAvailability: 'online' }));
      onOpenAdminPortal();
    } catch (err) {
      setAdminError(err.message || 'Invalid administrator access code.');
    } finally {
      setAdminBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await apiFetch('/api/support/status');
        if (!active) return;
        setStatus({ ...s, loading: false, serverReachable: true });

        const token = await ensureUserChatSession(profileName || 'Wellness Guest');
        const list = await apiFetch('/api/support/conversations', { token });
        if (!active) return;
        const open = (list.conversations || []).find((c) => c.status !== 'closed') || null;
        setOpenConversation(open);
      } catch {
        if (!active) return;
        setStatus((prev) => ({ ...prev, loading: false, serverReachable: false }));
      }
    })();
    return () => {
      active = false;
    };
  }, [profileName]);

  const adminBadgeLabel =
    status.adminAvailability === 'online'
      ? 'Admin Online'
      : status.adminAvailability === 'unavailable'
        ? 'Admin Unavailable'
        : 'Admin Offline';

  return (
    <div className="stack-lg fade-in-up">
      <IOSGlassCard className="stack-sm">
        <span className="pill-badge" style={{ alignSelf: 'flex-start' }}>
          Support Center
        </span>
        <h1 className="display-title">How can we support you today?</h1>
        <p className="subtitle">
          Choose between real-time support with a human administrator or instant general PCOS
          wellness guidance with Bloom AI.
        </p>
        {!status.loading && !status.serverReachable ? (
          <div className="stack-sm">
            <p className="muted-note" style={{ color: 'var(--danger-text)' }}>
              Chat backend server is offline or unreachable. Start it on your desktop with{' '}
              <code>npm run server</code>, or set your desktop server URL below for mobile APK use.
            </p>
            <button
              type="button"
              className="btn-secondary"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => setShowServerConfig((v) => !v)}
            >
              <Wifi size={14} /> {showServerConfig ? 'Hide Server URL' : 'Configure Server URL'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn-ghost"
            style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
            onClick={() => setShowServerConfig((v) => !v)}
          >
            <Wifi size={13} />{' '}
            {getApiBaseUrl() ? `Server: ${getApiBaseUrl()}` : 'Configure Mobile Server URL'}
          </button>
        )}

        {showServerConfig ? (
          <form onSubmit={handleSaveServerUrl} className="row-center" style={{ gap: 8, flexWrap: 'wrap' }}>
            <input
              type="url"
              className="input-glass"
              style={{ flex: 1, minWidth: 210 }}
              placeholder="http://192.168.x.x:8787"
              value={serverUrlInput}
              onChange={(e) => setServerUrlInput(e.target.value)}
            />
            <button type="submit" className="btn-primary">
              Connect
            </button>
          </form>
        ) : null}
      </IOSGlassCard>

      <div className="support-cards-grid">
        {/* CARD 1 — HUMAN SUPPORT */}
        <IOSGlassCard className="stack-md">
          <div className="row-between">
            <span className="pill-badge" style={{ padding: 10, borderRadius: 14 }}>
              <Headset size={22} color="var(--primary)" />
            </span>
            <span className="pill-badge">
              {status.loading ? 'Checking...' : adminBadgeLabel}
            </span>
          </div>

          <div className="stack-sm">
            <h2 className="section-title" style={{ fontSize: '1.14rem' }}>
              Chat with our support team
            </h2>
            <p className="subtitle">Connect with a human administrator.</p>
          </div>

          {openConversation ? (
            <div className="history-item">
              <span>
                Open conversation ({openConversation.status})
              </span>
              <span className="muted-note">Resume anytime</span>
            </div>
          ) : null}

          <button type="button" className="btn-primary" onClick={onOpenHumanChat}>
            {openConversation ? 'Resume Conversation' : 'Start Conversation'}{' '}
            <ArrowRight size={16} />
          </button>
        </IOSGlassCard>

        {/* CARD 2 — AI WELLNESS SUPPORT */}
        <IOSGlassCard className="stack-md">
          <div className="row-between">
            <span
              className="pill-badge"
              style={{ padding: 10, borderRadius: 14, color: 'var(--section-yoga)' }}
            >
              <Sparkles size={22} color="var(--section-yoga)" />
            </span>
            <span className="pill-badge">
              {status.loading
                ? 'Checking...'
                : status.ai?.available
                  ? 'Bloom AI Ready'
                  : 'API Key Required'}
            </span>
          </div>

          <div className="stack-sm">
            <h2 className="section-title" style={{ fontSize: '1.14rem' }}>
              Bloom AI
            </h2>
            <p className="subtitle">Get instant mindful wellness &amp; lifestyle guidance.</p>
          </div>

          <p className="muted-note">
            General wellness education powered by Google Gemini on our secure backend. Not medical
            advice.
          </p>

          <button type="button" className="btn-primary" onClick={onOpenBloomAI}>
            Start AI Conversation <ArrowRight size={16} />
          </button>
        </IOSGlassCard>
      </div>

      <IOSGlassCard className="stack-md">
        <div className="row-between">
          <div className="row-center">
            <Shield size={18} color="var(--champagne)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>Administrator Login Panel</div>
              <div className="muted-note">
                Sign in as an administrator to go Online and manage live support chats
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShowAdminPanel((p) => !p)}
          >
            {showAdminPanel ? 'Hide' : 'Show'}
          </button>
        </div>

        {showAdminPanel ? (
          <form className="stack-sm" onSubmit={handleInlineAdminLogin}>
            <div className="quick-actions-row">
              <input
                type="text"
                className="input-glass"
                placeholder="Administrator name"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
              />
              <input
                type="password"
                className="input-glass"
                placeholder="Administrator access code"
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

            <div className="row-between">
              <button type="submit" className="btn-primary" disabled={adminBusy}>
                {adminBusy ? 'Signing In...' : 'Sign In & Go Online'}
              </button>
              <button type="button" className="btn-secondary" onClick={onOpenAdminPortal}>
                Open Admin Portal
              </button>
            </div>
          </form>
        ) : null}
      </IOSGlassCard>
    </div>
  );
}
