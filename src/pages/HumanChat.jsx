import { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, Send, Plus, Lock, RefreshCw, Trash2 } from 'lucide-react';
import { IOSGlassCard } from '../components/IOSPrimitives';
import {
  apiFetch,
  ensureUserChatSession,
  connectChatWebSocket,
  clearChatSessionTokens,
} from '../utils/chatClient';
import { formatTimeShort } from '../utils/dateKey';

export default function HumanChat({ profileName, onBack, onNotifyReply }) {
  const [token, setToken] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [adminStatus, setAdminStatus] = useState('offline');
  const [wsState, setWsState] = useState('connecting');
  const [adminTyping, setAdminTyping] = useState(false);
  const [unreadMap, setUnreadMap] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [hasMore, setHasMore] = useState(false);

  const wsRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const onNotifyReplyRef = useRef(onNotifyReply);
  const lastTypingSentRef = useRef(0);
  const activeConvIdRef = useRef(null);
  activeConvIdRef.current = activeConv?.id || null;

  useEffect(() => {
    onNotifyReplyRef.current = onNotifyReply;
  }, [onNotifyReply]);

  const loadMessages = useCallback(async (tok, convId, before = '') => {
    const query = before ? `?limit=25&before=${encodeURIComponent(before)}` : '?limit=25';
    const data = await apiFetch(`/api/support/conversations/${encodeURIComponent(convId)}/messages${query}`, {
      token: tok,
    });
    const list = data.messages || [];
    setHasMore(list.length === 25);
    if (before) {
      setMessages((prev) => [...list, ...prev]);
    } else {
      setMessages(list);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const statusData = await apiFetch('/api/support/status');
        if (active) setAdminStatus(statusData.adminAvailability || 'offline');

        let tok = await ensureUserChatSession(profileName || 'Wellness Guest');
        if (!active) return;
        setToken(tok);

        let listData;
        try {
          listData = await apiFetch('/api/support/conversations', { token: tok });
        } catch (err) {
          if (err?.status === 401) {
            clearChatSessionTokens();
            tok = await ensureUserChatSession(profileName || 'Wellness Guest');
            if (!active) return;
            setToken(tok);
            listData = await apiFetch('/api/support/conversations', { token: tok });
          } else {
            throw err;
          }
        }
        if (!active) return;
        const convs = listData.conversations || [];
        setConversations(convs);

        const firstOpen = convs.find((c) => c.status !== 'closed') || convs[0] || null;
        if (firstOpen) {
          setActiveConv(firstOpen);
          await loadMessages(tok, firstOpen.id);
        }
      } catch (err) {
        if (active) setErrorMsg(err.message || 'Unable to connect to Human Support.');
      }
    })();

    return () => {
      active = false;
    };
  }, [profileName, loadMessages]);

  useEffect(() => {
    if (!token) return undefined;
    const client = connectChatWebSocket(token, {
      onStatusChange: (st) => {
        setWsState(st);
        if (st === 'connected') {
          apiFetch('/api/support/status')
            .then((s) => setAdminStatus(s.adminAvailability || 'offline'))
            .catch(() => {});
        }
      },
      onEvent: (evt) => {
        if (evt.type === 'presence' && evt.adminAvailability) {
          setAdminStatus(evt.adminAvailability);
          return;
        }
        if (evt.type === 'typing' && evt.senderRole === 'admin') {
          if (evt.conversationId === activeConvIdRef.current) {
            setAdminTyping(Boolean(evt.isTyping));
          }
          return;
        }
        if (evt.type === 'conversation:deleted' && evt.conversationId) {
          setConversations((prev) => prev.filter((c) => c.id !== evt.conversationId));
          if (evt.conversationId === activeConvIdRef.current) {
            setActiveConv(null);
            setMessages([]);
          }
          return;
        }
        if (evt.type === 'conversation:updated' && evt.conversation) {
          setConversations((prev) =>
            prev.map((c) => (c.id === evt.conversation.id ? evt.conversation : c))
          );
          if (evt.conversation.id === activeConvIdRef.current) {
            setActiveConv(evt.conversation);
          }
          return;
        }
        if (evt.type === 'message:new' && evt.message) {
          if (evt.conversationId === activeConvIdRef.current) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === evt.message.id)) return prev;
              if (evt.message.client_msg_id && prev.some((m) => m.id === evt.message.client_msg_id)) {
                return prev.map((m) => (m.id === evt.message.client_msg_id ? evt.message : m));
              }
              return [...prev, evt.message];
            });
            setAdminTyping(false);
          } else {
            setUnreadMap((prev) => ({
              ...prev,
              [evt.conversationId]: (prev[evt.conversationId] || 0) + 1,
            }));
          }
          if (evt.message.sender_role === 'admin') {
            onNotifyReplyRef.current?.({
              title: 'Support Reply',
              body:
                evt.message.message_content?.slice(0, 80) ||
                'New reply from Human Support Representative.',
            });
          }
        }
      },
    });
    wsRef.current = client;
    return () => client?.close();
  }, [token]);

  useEffect(() => {
    if (activeConv?.id && wsRef.current) {
      wsRef.current.send({ type: 'subscribe', conversationId: activeConv.id });
    }
  }, [activeConv?.id]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleSelectConversation = async (conv) => {
    setActiveConv(conv);
    setUnreadMap((prev) => ({ ...prev, [conv.id]: 0 }));
    if (token) {
      await loadMessages(token, conv.id);
    }
  };

  const handleStartNew = async () => {
    setErrorMsg('');
    try {
      const activeToken = token || (await ensureUserChatSession(profileName || 'Wellness Guest'));
      if (!token) setToken(activeToken);
      const data = await apiFetch('/api/support/conversations', {
        method: 'POST',
        token: activeToken,
        body: {},
      });
      setConversations((prev) => [data.conversation, ...prev]);
      setActiveConv(data.conversation);
      setMessages([]);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to reach support server.');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setErrorMsg('');
    setDraft('');

    const clientMsgId = `cm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const optimistic = {
      id: clientMsgId,
      sender_role: 'user',
      message_content: text,
      message_status: 'sending',
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const activeToken = token || (await ensureUserChatSession(profileName || 'Wellness Guest'));
      if (!token) setToken(activeToken);
      let targetConv = activeConv;
      if (!targetConv) {
        const created = await apiFetch('/api/support/conversations', {
          method: 'POST',
          token: activeToken,
          body: { message: text, clientMsgId },
        });
        targetConv = created.conversation;
        setConversations((prev) => [targetConv, ...prev]);
        setActiveConv(targetConv);
        if (created.message) {
          setMessages([created.message]);
        }
        return;
      }

      const data = await apiFetch(`/api/support/conversations/${encodeURIComponent(targetConv.id)}/messages`, {
        method: 'POST',
        token: activeToken,
        body: { content: text, clientMsgId },
      });
      setMessages((prev) => {
        const withoutDup = prev.filter((m) => m.id !== data.message.id);
        const replaced = withoutDup.map((m) => (m.id === clientMsgId ? data.message : m));
        return replaced.some((m) => m.id === data.message.id)
          ? replaced
          : [...replaced, data.message];
      });
      wsRef.current?.send({ type: 'typing', conversationId: targetConv.id, isTyping: false });
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) => (m.id === clientMsgId ? { ...m, message_status: 'failed' } : m))
      );
      setErrorMsg(err.message || 'Failed to send message.');
    }
  };

  const handleDeleteConversation = async (convId) => {
    if (!token) return;
    try {
      await apiFetch(`/api/support/conversations/${encodeURIComponent(convId)}`, {
        method: 'DELETE',
        token,
      });
      const remaining = conversations.filter((c) => c.id !== convId);
      setConversations(remaining);
      if (activeConv?.id === convId) {
        const next = remaining[0] || null;
        setActiveConv(next);
        if (next) {
          await loadMessages(token, next.id);
        } else {
          setMessages([]);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not delete conversation.');
    }
  };

  const handleToggleClose = async () => {
    if (!activeConv || !token) return;
    const nextStatus = activeConv.status === 'closed' ? 'waiting' : 'closed';
    try {
      const data = await apiFetch(`/api/support/conversations/${encodeURIComponent(activeConv.id)}`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
      });
      setActiveConv(data.conversation);
      setConversations((prev) =>
        prev.map((c) => (c.id === data.conversation.id ? data.conversation : c))
      );
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="stack-md fade-in-up">
      <div className="row-between">
        <button type="button" className="btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Support Center
        </button>
        <div className="row-center" style={{ gap: 8 }}>
          <span className="pill-badge">Admin: {adminStatus}</span>
          <span className="pill-badge">
            {wsState === 'connected' ? 'Live' : 'Offline / Reconnecting'}
          </span>
        </div>
      </div>

      {errorMsg ? (
        <IOSGlassCard tight>
          <p className="muted-note" style={{ color: 'var(--danger-text)' }}>
            {errorMsg}
          </p>
        </IOSGlassCard>
      ) : null}

      <div className="chat-workspace">
        {/* Conversation List */}
        <IOSGlassCard className="stack-sm">
          <div className="row-between">
            <h2 className="section-title">Conversations</h2>
            <button type="button" className="btn-ghost" onClick={handleStartNew}>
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
                    style={{ flex: 1, textAlign: 'left' }}
                    onClick={() => handleSelectConversation(c)}
                  >
                    <div style={{ fontWeight: 600 }}>Support #{c.id.slice(-5)}</div>
                    <div className="muted-note">{c.status}</div>
                  </button>
                  {unreadMap[c.id] ? (
                    <span className="pill-badge">{unreadMap[c.id]} new</span>
                  ) : null}
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ color: 'var(--danger-text)', padding: '3px 6px' }}
                    onClick={() => handleDeleteConversation(c.id)}
                    aria-label={`Delete conversation Support #${c.id.slice(-5)}`}
                    title="Delete conversation"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted-note">No conversations yet. Send a message to start.</p>
          )}
        </IOSGlassCard>

        {/* Message Thread */}
        <IOSGlassCard className="chat-thread-card">
          <div className="chat-thread-header">
            <div className="row-center">
              <div className="avatar-ring" style={{ width: 38, height: 38 }}>
                <span className="avatar-inner" style={{ fontSize: '0.95rem' }}>
                  SA
                </span>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Human Support Team</div>
                <div className="muted-note">
                  {activeConv ? `Status: ${activeConv.status}` : 'New conversation'}
                </div>
              </div>
            </div>

            {activeConv ? (
              <button type="button" className="btn-secondary" onClick={handleToggleClose}>
                {activeConv.status === 'closed' ? (
                  <>
                    <RefreshCw size={13} /> Request Assistance
                  </>
                ) : (
                  <>
                    <Lock size={13} /> Close Chat
                  </>
                )}
              </button>
            ) : null}
          </div>

          <div ref={scrollContainerRef} className="chat-messages-scroll">
            {hasMore && activeConv ? (
              <button
                type="button"
                className="btn-ghost"
                style={{ alignSelf: 'center' }}
                onClick={() => loadMessages(token, activeConv.id, messages[0]?.created_at)}
              >
                Load earlier messages
              </button>
            ) : null}

            {messages.length === 0 ? (
              <p className="muted-note" style={{ textAlign: 'center', marginTop: 24 }}>
                Send a message to connect with a human administrator.
              </p>
            ) : (
              messages.map((m) => {
                const isMine = m.sender_role === 'user';
                return (
                  <div key={m.id} className={`chat-bubble-row ${isMine ? 'mine' : 'theirs'}`}>
                    {!isMine ? (
                      <span
                        className="muted-note"
                        style={{ fontSize: '0.67rem', fontWeight: 600, color: 'var(--primary)' }}
                      >
                        Human Support Representative
                      </span>
                    ) : null}
                    <div className="chat-bubble">{m.message_content}</div>
                    <span className="muted-note" style={{ fontSize: '0.67rem' }}>
                      {formatTimeShort(m.created_at)}
                      {isMine ? ` • ${m.message_status}` : ''}
                    </span>
                  </div>
                );
              })
            )}

            {adminTyping ? <div className="typing-dots">Administrator is typing...</div> : null}
          </div>

          <form className="chat-composer" onSubmit={handleSend}>
            <input
              type="text"
              className="input-glass"
              placeholder={
                activeConv?.status === 'closed'
                  ? 'Reopen conversation to send a message...'
                  : 'Write a message to support...'
              }
              disabled={activeConv?.status === 'closed'}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (activeConv?.id) {
                  const now = Date.now();
                  if (!e.target.value.length || now - lastTypingSentRef.current > 1500) {
                    lastTypingSentRef.current = now;
                    wsRef.current?.send({
                      type: 'typing',
                      conversationId: activeConv.id,
                      isTyping: e.target.value.length > 0,
                    });
                  }
                }
              }}
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={!draft.trim() || activeConv?.status === 'closed'}
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </form>
        </IOSGlassCard>
      </div>
    </div>
  );
}
