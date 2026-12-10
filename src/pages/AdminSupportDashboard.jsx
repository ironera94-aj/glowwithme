import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Shield,
  Send,
  Search,
  CheckCircle2,
  RefreshCw,
  LogOut,
  StickyNote,
  Trash2,
  Users,
  Bell,
} from 'lucide-react';
import { IOSGlassCard, IOSSegmentedControl } from '../components/IOSPrimitives';
import PasswordInput from '../components/PasswordInput';
import AdminTemplatePanel from '../components/AdminTemplatePanel';
import { SUPPORT_CATEGORIES, WORKFLOW_STAGES } from '../data/adminTemplates';
import {
  apiFetch,
  getStoredAdminToken,
  signInAdmin,
  clearAdminToken,
  connectChatWebSocket,
} from '../utils/chatClient';
import { formatTimeShort } from '../utils/dateKey';

export default function AdminSupportDashboard({ onBack, onNotifyAssignment }) {
  const [adminToken, setAdminToken] = useState(getStoredAdminToken);
  const [adminCode, setAdminCode] = useState('');
  const [authError, setAuthError] = useState('');

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [availability, setAvailability] = useState('online');
  const [conversations, setConversations] = useState([]);
  const [loggedInUsersCount, setLoggedInUsersCount] = useState(0);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [notes, setNotes] = useState([]);
  const [stageHistory, setStageHistory] = useState([]);
  const [showStageHistory, setShowStageHistory] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [unreadMap, setUnreadMap] = useState({});

  const wsRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const onNotifyAssignmentRef = useRef(onNotifyAssignment);
  const lastTypingSentRef = useRef(0);
  const activeConvIdRef = useRef(null);
  activeConvIdRef.current = activeConv?.id || null;

  useEffect(() => {
    onNotifyAssignmentRef.current = onNotifyAssignment;
  }, [onNotifyAssignment]);

  const loadConversations = useCallback(async (tok, filter, q) => {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('status', filter);
    if (q) params.set('q', q);
    const data = await apiFetch(`/api/admin/conversations?${params.toString()}`, { token: tok });
    setConversations(data.conversations || []);
    if (typeof data.loggedInUsersCount === 'number') {
      setLoggedInUsersCount(data.loggedInUsersCount);
    }
  }, []);

  const loadThreadAndNotes = useCallback(async (tok, convId) => {
    const [mData, nData, wData] = await Promise.all([
      apiFetch(`/api/support/conversations/${encodeURIComponent(convId)}/messages?limit=50`, {
        token: tok,
      }),
      apiFetch(`/api/admin/conversations/${encodeURIComponent(convId)}/notes`, { token: tok }),
      apiFetch(`/api/admin/conversations/${encodeURIComponent(convId)}/workflow`, { token: tok }).catch(
        () => ({ stageHistory: [] })
      ),
    ]);
    setMessages(mData.messages || []);
    setNotes(nData.notes || []);
    setStageHistory(wData.stageHistory || []);
  }, []);

  useEffect(() => {
    if (!adminToken) return undefined;
    const handleAuthExpiry = (err) => {
      if (err?.status === 401 || err?.status === 403) {
        clearAdminToken();
        setAdminToken('');
        setAuthError('Admin session expired or server restarted. Please sign in again.');
      }
    };
    loadConversations(adminToken, statusFilter, searchQuery).catch(handleAuthExpiry);
    return undefined;
  }, [adminToken, statusFilter, searchQuery, loadConversations]);

  useEffect(() => {
    if (!adminToken) return undefined;
    const handleAuthExpiry = (err) => {
      if (err?.status === 401 || err?.status === 403) {
        clearAdminToken();
        setAdminToken('');
        setAuthError('Admin session expired or server restarted. Please sign in again.');
      }
    };
    apiFetch('/api/admin/presence', {
      method: 'POST',
      token: adminToken,
      body: { status: 'online' },
    }).catch(handleAuthExpiry);

    const client = connectChatWebSocket(adminToken, {
      onEvent: (evt) => {
        if (evt.type === 'conversation:new' && evt.conversation) {
          setConversations((prev) => [evt.conversation, ...prev]);
          setUnreadMap((prev) => ({
            ...prev,
            [evt.conversation.id]: (prev[evt.conversation.id] || 0) + 1,
          }));
          onNotifyAssignmentRef.current?.({
            title: 'New Support Chat',
            body: `${evt.conversation.user_name || 'A user'} started a chat conversation.`,
          });
          return;
        }
        if (evt.type === 'conversation:deleted' && evt.conversationId) {
          setConversations((prev) => prev.filter((c) => c.id !== evt.conversationId));
          if (evt.conversationId === activeConvIdRef.current) {
            setActiveConv(null);
            setMessages([]);
            setNotes([]);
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
            setMessages((prev) =>
              prev.some((m) => m.id === evt.message.id) ? prev : [...prev, evt.message]
            );
          } else {
            setUnreadMap((prev) => ({
              ...prev,
              [evt.conversationId]: (prev[evt.conversationId] || 0) + 1,
            }));
          }
          if (evt.message.sender_role === 'user') {
            onNotifyAssignmentRef.current?.({
              title: 'New User Message',
              body: evt.message.message_content?.slice(0, 80) || 'A user sent a support message.',
            });
          }
        }
      },
    });
    wsRef.current = client;
    return () => client?.close();
  }, [adminToken]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const data = await signInAdmin(adminCode);
      setAdminToken(data.token);
      setAdminCode('');
    } catch (err) {
      setAuthError(err.message || 'Invalid administrator access code.');
    }
  };

  const handleAvailabilityChange = async (nextStatus) => {
    setAvailability(nextStatus);
    if (!adminToken) return;
    await apiFetch('/api/admin/presence', {
      method: 'POST',
      token: adminToken,
      body: { status: nextStatus },
    });
  };

  const handleSelectConversation = async (conv) => {
    setActiveConv(conv);
    setUnreadMap((prev) => ({ ...prev, [conv.id]: 0 }));
    await loadThreadAndNotes(adminToken, conv.id);
    wsRef.current?.send({ type: 'subscribe', conversationId: conv.id });
  };

  const handleAssignSelf = async () => {
    if (!activeConv || !adminToken) return;
    const data = await apiFetch(`/api/support/conversations/${encodeURIComponent(activeConv.id)}`, {
      method: 'PATCH',
      token: adminToken,
      body: { assignToSelf: true },
    });
    setActiveConv(data.conversation);
    setConversations((prev) =>
      prev.map((c) => (c.id === data.conversation.id ? data.conversation : c))
    );
  };

  const handleUpdateStatus = async (status) => {
    if (!activeConv || !adminToken) return;
    const data = await apiFetch(`/api/support/conversations/${encodeURIComponent(activeConv.id)}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status },
    });
    setActiveConv(data.conversation);
    setConversations((prev) =>
      prev.map((c) => (c.id === data.conversation.id ? data.conversation : c))
    );
  };

  const handleUpdateWorkflow = async (patch) => {
    if (!activeConv || !adminToken) return;
    const data = await apiFetch(
      `/api/admin/conversations/${encodeURIComponent(activeConv.id)}/workflow`,
      {
        method: 'PATCH',
        token: adminToken,
        body: patch,
      }
    );
    if (data.conversation) {
      setActiveConv(data.conversation);
      setConversations((prev) =>
        prev.map((c) => (c.id === data.conversation.id ? data.conversation : c))
      );
    }
    if (Array.isArray(data.stageHistory)) {
      setStageHistory(data.stageHistory);
    }
  };

  const handleDeleteConversation = async (convId) => {
    if (!adminToken || !convId) return;
    await apiFetch(`/api/support/conversations/${encodeURIComponent(convId)}`, {
      method: 'DELETE',
      token: adminToken,
    });
    const remaining = conversations.filter((c) => c.id !== convId);
    setConversations(remaining);
    if (activeConv?.id === convId) {
      setActiveConv(null);
      setMessages([]);
      setNotes([]);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    const content = replyDraft.trim();
    if (!content || !activeConv || !adminToken) return;
    setReplyDraft('');
    const data = await apiFetch(
      `/api/support/conversations/${encodeURIComponent(activeConv.id)}/messages`,
      {
        method: 'POST',
        token: adminToken,
        body: { content },
      }
    );
    setMessages((prev) =>
      prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
    );
    wsRef.current?.send({ type: 'typing', conversationId: activeConv.id, isTyping: false });
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    const note = noteDraft.trim();
    if (!note || !activeConv || !adminToken) return;
    setNoteDraft('');
    const data = await apiFetch(
      `/api/admin/conversations/${encodeURIComponent(activeConv.id)}/notes`,
      {
        method: 'POST',
        token: adminToken,
        body: { note },
      }
    );
    setNotes((prev) => [data.note, ...prev]);
  };

  if (!adminToken) {
    return (
      <div className="stack-lg fade-in-up" style={{ maxWidth: 460, margin: '0 auto' }}>
        <button type="button" className="btn-secondary" onClick={onBack} style={{ alignSelf: 'flex-start' }}>
          <ArrowLeft size={16} /> Back to Support Center
        </button>

        <form className="glass-card stack-md" onSubmit={handleAdminLogin}>
          <div className="row-center">
            <Shield size={20} color="var(--champagne)" />
            <h1 className="section-title">Protected Admin Support Portal</h1>
          </div>
          <p className="subtitle">
            Enter your server-configured administrator access code (<code>ADMIN_ACCESS_CODE</code>)
            to manage user support conversations.
          </p>
          <PasswordInput
            placeholder="Administrator access code"
            value={adminCode}
            onChange={(e) => setAdminCode(e.target.value)}
            required
          />
          {authError ? (
            <p className="muted-note" style={{ color: 'var(--danger-text)' }}>
              {authError}
            </p>
          ) : null}
          <button type="submit" className="btn-primary">
            Sign In as Administrator
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="stack-md fade-in-up">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <button type="button" className="btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Support Center
        </button>
        <div className="row-center" style={{ gap: 8, flexWrap: 'wrap' }}>
          {(() => {
            const totalUnread = Object.values(unreadMap).reduce((s, n) => s + Number(n || 0), 0);
            return (
              <span
                className="pill-badge"
                style={
                  totalUnread > 0
                    ? { background: 'var(--primary)', color: '#FFFFFF', fontWeight: 700 }
                    : undefined
                }
                title="Unread user messages & new conversations"
              >
                <Bell size={13} style={{ marginRight: 5 }} />
                {totalUnread > 0 ? `${totalUnread} New Alert${totalUnread > 1 ? 's' : ''}` : 'No New Alerts'}
              </span>
            );
          })()}
          <span className="pill-badge" title="Active user sessions logged in">
            <Users size={13} style={{ marginRight: 5 }} />
            Users Logged In: {loggedInUsersCount}
          </span>
          <IOSSegmentedControl
            ariaLabel="Admin availability"
            value={availability}
            onChange={handleAvailabilityChange}
            options={[
              { value: 'online', label: 'Online' },
              { value: 'unavailable', label: 'Away' },
              { value: 'offline', label: 'Offline' },
            ]}
          />
          <button
            type="button"
            className="btn-danger-soft"
            onClick={() => {
              clearAdminToken();
              setAdminToken('');
            }}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </div>

      <div className="chat-workspace">
        {/* Queue & Search */}
        <IOSGlassCard className="stack-sm">
          <h2 className="section-title">Support Queue</h2>
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="search"
              className="input-glass"
              style={{ paddingLeft: 32 }}
              placeholder="Search user or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <IOSSegmentedControl
            ariaLabel="Filter queue"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'waiting', label: 'Waiting' },
              { value: 'active', label: 'Active' },
              { value: 'closed', label: 'Closed' },
            ]}
          />

          <div className="history-list">
            {conversations.length > 0 ? (
              conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="history-item"
                  style={{
                    borderColor: activeConv?.id === c.id ? 'var(--primary)' : 'var(--border)',
                    background: activeConv?.id === c.id ? 'var(--champagne-soft)' : 'var(--surface)',
                  }}
                  onClick={() => handleSelectConversation(c)}
                >
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 600 }}>{c.user_name || 'User'}</div>
                    <div className="muted-note">
                      {c.status} • {c.id.slice(-5)}
                    </div>
                  </div>
                  {unreadMap[c.id] ? <span className="pill-badge">{unreadMap[c.id]}</span> : null}
                </button>
              ))
            ) : (
              <p className="muted-note">No conversations match this filter.</p>
            )}
          </div>
        </IOSGlassCard>

        {/* Active Conversation & Internal Notes */}
        <div className="stack-md">
          <IOSGlassCard className="chat-thread-card">
            <div className="chat-thread-header" style={{ flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 700 }}>
                  {activeConv ? `${activeConv.user_name || 'User'} (${activeConv.status})` : 'Select a conversation'}
                </div>
                {activeConv?.assigned_admin_id ? (
                  <div className="muted-note">Assigned to {activeConv.assigned_admin_id}</div>
                ) : null}
              </div>

              {activeConv ? (
                <div className="stack-sm" style={{ width: '100%' }}>
                  <div className="row-center" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn-secondary" onClick={handleAssignSelf}>
                      Assign to Me
                    </button>
                    {activeConv.status !== 'closed' ? (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleUpdateStatus('closed')}
                      >
                        <CheckCircle2 size={13} /> Resolve
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleUpdateStatus('active')}
                      >
                        <RefreshCw size={13} /> Reopen
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-danger-soft"
                      style={{ padding: '8px 11px', fontSize: '0.78rem' }}
                      onClick={() => handleDeleteConversation(activeConv.id)}
                      aria-label="Delete conversation"
                      title="Delete conversation"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>

                  <div className="row-center" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <select
                      className="input-glass"
                      style={{ flex: 1, minWidth: 160, padding: '5px 8px', fontSize: '0.74rem' }}
                      value={activeConv.category || 'General PCOS Support'}
                      onChange={(e) => handleUpdateWorkflow({ category: e.target.value })}
                      aria-label="Conversation category"
                    >
                      {SUPPORT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <select
                      className="input-glass"
                      style={{ flex: 1, minWidth: 150, padding: '5px 8px', fontSize: '0.74rem' }}
                      value={activeConv.workflow_stage || 'New Request'}
                      onChange={(e) => handleUpdateWorkflow({ stage: e.target.value })}
                      aria-label="Conversation workflow stage"
                    >
                      {WORKFLOW_STAGES.map((st) => (
                        <option key={st} value={st}>
                          Stage: {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                      onClick={() => setShowStageHistory((v) => !v)}
                    >
                      History ({stageHistory.length})
                    </button>
                  </div>

                  {showStageHistory ? (
                    <div
                      className="stack-sm"
                      style={{
                        maxHeight: 110,
                        overflowY: 'auto',
                        padding: 8,
                        borderRadius: 10,
                        background: 'var(--champagne-soft)',
                      }}
                    >
                      {stageHistory.length > 0 ? (
                        stageHistory.map((h) => (
                          <div key={h.id} className="row-between" style={{ fontSize: '0.7rem' }}>
                            <span>
                              <strong>{h.stage}</strong> by {h.changed_by_name}
                            </span>
                            <span className="muted-note">{formatTimeShort(h.created_at)}</span>
                          </div>
                        ))
                      ) : (
                        <span className="muted-note" style={{ fontSize: '0.7rem' }}>
                          No stage changes recorded yet.
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div ref={scrollContainerRef} className="chat-messages-scroll">
              {messages.map((m) => {
                const isMine = m.sender_role === 'admin';
                return (
                  <div key={m.id} className={`chat-bubble-row ${isMine ? 'mine' : 'theirs'}`}>
                    <div className="chat-bubble">{m.message_content}</div>
                    <span className="muted-note" style={{ fontSize: '0.67rem' }}>
                      {formatTimeShort(m.created_at)}
                    </span>
                  </div>
                );
              })}
            </div>

            {activeConv ? (
              <AdminTemplatePanel
                userName={activeConv.user_name}
                selectedCategory={activeConv.category || 'General PCOS Support'}
                onSelectCategory={(category) => handleUpdateWorkflow({ category })}
                onInsertTemplate={(text) => setReplyDraft(text)}
              />
            ) : null}

            <form className="chat-composer" onSubmit={handleSendReply}>
              <textarea
                rows={2}
                className="input-glass"
                style={{ resize: 'none', lineHeight: 1.35 }}
                placeholder="Reply to user (edit templates here before sending)..."
                disabled={!activeConv}
                value={replyDraft}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendReply(e);
                  }
                }}
                onChange={(e) => {
                  setReplyDraft(e.target.value);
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
                disabled={!activeConv || !replyDraft.trim()}
                aria-label="Send admin reply"
              >
                <Send size={16} />
              </button>
            </form>
          </IOSGlassCard>

          {activeConv ? (
            <IOSGlassCard className="stack-sm">
              <div className="row-center">
                <StickyNote size={16} color="var(--champagne)" />
                <h3 className="section-title">Internal Admin Notes (Private)</h3>
              </div>
              <form className="row-center" style={{ gap: 8 }} onSubmit={handleAddNote}>
                <input
                  type="text"
                  className="input-glass"
                  placeholder="Add internal note (never visible to user)..."
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                />
                <button type="submit" className="btn-secondary">
                  Save Note
                </button>
              </form>
              {notes.map((n) => (
                <div key={n.id} className="history-item">
                  <span>{n.note_content}</span>
                  <span className="muted-note">{formatTimeShort(n.created_at)}</span>
                </div>
              ))}
            </IOSGlassCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
