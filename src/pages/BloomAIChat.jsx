import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Sparkles,
  Send,
  Copy,
  RotateCcw,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  Headset,
  Plus,
} from 'lucide-react';
import { IOSGlassCard, IOSSwitch } from '../components/IOSPrimitives';
import { apiFetch, ensureUserChatSession } from '../utils/chatClient';
import { formatTimeShort } from '../utils/dateKey';

const SUGGESTED_QUESTIONS = [
  'How can I build healthy daily habits?',
  'Explain my cycle calendar.',
  'Suggest a gentle yoga routine.',
  'How can I improve my sleep routine?',
  'Help me understand my symptom tracker.',
  'How can I stay hydrated and energized?',
];

export default function BloomAIChat({
  profileName,
  consentedSummary,
  onBack,
  onEscalateToHuman,
}) {
  const [token, setToken] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loadingReply, setLoadingReply] = useState(false);
  const [consentPersonalContext, setConsentPersonalContext] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const scrollContainerRef = useRef(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const tok = await ensureUserChatSession(profileName || 'Wellness Guest');
        if (!active) return;
        setToken(tok);
        const list = await apiFetch('/api/ai/conversations', { token: tok });
        if (!active) return;
        const convs = list.conversations || [];
        setConversations(convs);
        if (convs[0]) {
          setActiveConv(convs[0]);
          const msgs = await apiFetch(`/api/ai/conversations/${encodeURIComponent(convs[0].id)}/messages`, {
            token: tok,
          });
          if (active) setMessages(msgs.messages || []);
        }
      } catch (err) {
        if (active) setErrorMsg(err.message || 'Unable to connect to Bloom AI.');
      }
    })();
    return () => {
      active = false;
    };
  }, [profileName]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, loadingReply]);

  const requireToken = async () => {
    if (token) return token;
    const tok = await ensureUserChatSession(profileName || 'Wellness Guest');
    setToken(tok);
    return tok;
  };

  const handleSelectConv = async (conv) => {
    setActiveConv(conv);
    setErrorMsg('');
    try {
      const activeToken = await requireToken();
      const data = await apiFetch(`/api/ai/conversations/${encodeURIComponent(conv.id)}/messages`, {
        token: activeToken,
      });
      setMessages(data.messages || []);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load conversation.');
    }
  };

  const handleNewConv = async () => {
    setErrorMsg('');
    try {
      const activeToken = await requireToken();
      const data = await apiFetch('/api/ai/conversations', {
        method: 'POST',
        token: activeToken,
        body: { title: `Bloom AI (${conversations.length + 1})` },
      });
      setConversations((prev) => [data.conversation, ...prev]);
      setActiveConv(data.conversation);
      setMessages([]);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to start a new Bloom AI chat.');
    }
  };

  const sendPrompt = async (text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed || loadingReply) return;
    setErrorMsg('');
    setDraft('');
    setLoadingReply(true);

    try {
      const activeToken = await requireToken();
      let targetConv = activeConv;
      if (!targetConv) {
        const created = await apiFetch('/api/ai/conversations', {
          method: 'POST',
          token: activeToken,
          body: { title: trimmed.slice(0, 40) },
        });
        targetConv = created.conversation;
        setConversations((prev) => [targetConv, ...prev]);
        setActiveConv(targetConv);
      }

      const data = await apiFetch(
        `/api/ai/conversations/${encodeURIComponent(targetConv.id)}/messages`,
        {
          method: 'POST',
          token: activeToken,
          timeoutMs: 25000,
          body: {
            content: trimmed,
            consentGranted: consentPersonalContext,
            context: consentPersonalContext ? consentedSummary : null,
          },
        }
      );

      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
    } catch (err) {
      setErrorMsg(
        err.message ||
          'Bloom AI server is not connected. Please start the backend or configure your server URL.'
      );
    } finally {
      setLoadingReply(false);
    }
  };

  const handleClear = async () => {
    if (!activeConv) return;
    try {
      const activeToken = await requireToken();
      await apiFetch(`/api/ai/conversations/${encodeURIComponent(activeConv.id)}/messages`, {
        method: 'DELETE',
        token: activeToken,
      });
      setMessages([]);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to clear messages.');
    }
  };

  const handleDeleteConv = async (convId) => {
    try {
      const activeToken = await requireToken();
      await apiFetch(`/api/ai/conversations/${encodeURIComponent(convId)}`, {
        method: 'DELETE',
        token: activeToken,
      });
      const remaining = conversations.filter((c) => c.id !== convId);
      setConversations(remaining);
      if (activeConv?.id === convId) {
        setActiveConv(remaining[0] || null);
        if (remaining[0]) {
          const data = await apiFetch(
            `/api/ai/conversations/${encodeURIComponent(remaining[0].id)}/messages`,
            { token: activeToken }
          );
          setMessages(data.messages || []);
        } else {
          setMessages([]);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to delete conversation.');
    }
  };

  const handleFeedback = async (msgId, feedback) => {
    try {
      const activeToken = await requireToken();
      await apiFetch(`/api/ai/messages/${encodeURIComponent(msgId)}/feedback`, {
        method: 'POST',
        token: activeToken,
        body: { feedback },
      });
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, feedback } : m)));
    } catch (err) {
      setErrorMsg(err.message || 'Unable to submit feedback.');
    }
  };

  const lastUserPrompt = [...messages].reverse().find((m) => m.sender_role === 'user')?.message_content;

  return (
    <div className="stack-md fade-in-up">
      <div className="row-between">
        <button type="button" className="btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Support Center
        </button>
        <button type="button" className="btn-secondary" onClick={onEscalateToHuman}>
          <Headset size={15} /> Talk to Human Admin
        </button>
      </div>

      {/* Persistent Accessible Medical Disclaimer */}
      <IOSGlassCard tight style={{ background: 'var(--champagne-soft)' }}>
        <p className="muted-note" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
          Bloom AI provides general wellness information and is not a substitute for professional
          medical advice, diagnosis or treatment.
        </p>
      </IOSGlassCard>

      {/* Optional Consented Context */}
      <IOSGlassCard tight className="row-between">
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>
            Optional Personalized Wellness Context
          </div>
          <p className="muted-note">
            Off by default. When enabled, shares only minimal summary counts (goal, logged days)
            with Google Gemini—never your full history or other users&apos; data.
          </p>
        </div>
        <IOSSwitch
          checked={consentPersonalContext}
          label="Enable optional personalized AI context"
          onChange={setConsentPersonalContext}
        />
      </IOSGlassCard>

      {errorMsg ? (
        <IOSGlassCard tight>
          <div className="row-between">
            <p className="muted-note" style={{ color: 'var(--danger-text)' }}>
              {errorMsg}
            </p>
            {lastUserPrompt ? (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => sendPrompt(lastUserPrompt)}
              >
                <RotateCcw size={13} /> Retry
              </button>
            ) : null}
          </div>
        </IOSGlassCard>
      ) : null}

      <div className="chat-workspace">
        {/* AI Conversations Sidebar */}
        <IOSGlassCard className="stack-sm">
          <div className="row-between">
            <h2 className="section-title">Bloom AI Chats</h2>
            <button type="button" className="btn-ghost" onClick={handleNewConv}>
              <Plus size={14} /> New
            </button>
          </div>
          {conversations.length > 0 ? (
            <div className="history-list">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className="history-item"
                  style={{
                    borderColor: activeConv?.id === c.id ? 'var(--primary)' : 'var(--border)',
                    background: activeConv?.id === c.id ? 'var(--champagne-soft)' : 'var(--surface)',
                  }}
                >
                  <button
                    type="button"
                    style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}
                    onClick={() => handleSelectConv(c)}
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ color: 'var(--danger-text)', padding: '3px 6px' }}
                    onClick={() => handleDeleteConv(c.id)}
                    aria-label={`Delete ${c.title}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted-note">Start a conversation or tap a suggested topic.</p>
          )}
        </IOSGlassCard>

        {/* AI Chat Thread */}
        <IOSGlassCard className="chat-thread-card">
          <div className="chat-thread-header">
            <div className="row-center">
              <span className="pill-badge" style={{ padding: 8, borderRadius: 12 }}>
                <Sparkles size={18} color="var(--section-yoga)" />
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>Bloom AI</div>
                <div className="muted-note">Mindful Wellness Companion</div>
              </div>
            </div>
            {messages.length > 0 ? (
              <button type="button" className="btn-ghost" onClick={handleClear}>
                <Trash2 size={13} /> Clear
              </button>
            ) : null}
          </div>

          <div ref={scrollContainerRef} className="chat-messages-scroll">
            {messages.length === 0 ? (
              <div className="stack-md" style={{ marginTop: 8 }}>
                <p className="subtitle">
                  Hi {profileName || 'there'}! I&apos;m Bloom AI, your mindful wellness companion.
                  Ask me about daily wellness habits, nutrition, gentle yoga, sleep, or how to use
                  your trackers.
                </p>
                <div className="row-center" style={{ flexWrap: 'wrap', gap: 7 }}>
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="filter-chip"
                      onClick={() => sendPrompt(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isMine = m.sender_role === 'user';
                return (
                  <div key={m.id} className={`chat-bubble-row ${isMine ? 'mine' : 'theirs'}`}>
                    <div className="chat-bubble">{m.message_content}</div>
                    <div className="row-center" style={{ gap: 8 }}>
                      <span className="muted-note" style={{ fontSize: '0.67rem' }}>
                        {formatTimeShort(m.created_at)}
                      </span>
                      {!isMine ? (
                        <>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ padding: '2px 5px', fontSize: '0.68rem' }}
                            onClick={() => {
                              navigator.clipboard?.writeText(m.message_content);
                              setCopiedId(m.id);
                            }}
                          >
                            <Copy size={11} /> {copiedId === m.id ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{
                              padding: '2px 4px',
                              color: m.feedback === 'helpful' ? 'var(--accent-mint)' : undefined,
                            }}
                            onClick={() => handleFeedback(m.id, 'helpful')}
                            aria-label="Helpful"
                          >
                            <ThumbsUp size={11} />
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{
                              padding: '2px 4px',
                              color: m.feedback === 'not_helpful' ? 'var(--danger-text)' : undefined,
                            }}
                            onClick={() => handleFeedback(m.id, 'not_helpful')}
                            aria-label="Not helpful"
                          >
                            <ThumbsDown size={11} />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}

            {loadingReply ? <div className="typing-dots">Bloom AI is thinking...</div> : null}
          </div>

          {errorMsg ? (
            <div
              role="alert"
              style={{
                padding: '8px 12px',
                borderRadius: 12,
                background: 'rgba(217, 79, 108, 0.1)',
                color: 'var(--danger-text)',
                fontSize: '0.78rem',
                fontWeight: 500,
              }}
            >
              {errorMsg}
            </div>
          ) : null}

          <form
            className="chat-composer"
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(draft);
            }}
          >
            <input
              type="text"
              className="input-glass"
              placeholder="Ask Bloom AI a wellness question..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={!draft.trim() || loadingReply}
              aria-label="Send to Bloom AI"
            >
              <Send size={16} />
            </button>
          </form>
        </IOSGlassCard>
      </div>
    </div>
  );
}
