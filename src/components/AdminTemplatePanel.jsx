import { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, Star, Search, Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  SUPPORT_CATEGORIES,
  CATEGORY_QUESTIONS,
  QUICK_REPLIES,
  ESCALATION_TEMPLATES,
  CLOSING_TEMPLATES,
  CONVERSATION_GUIDE_STEPS,
  buildWelcomeTemplates,
} from '../data/adminTemplates';

const FAVORITES_KEY = 'lunaflow_admin_favorite_templates';

function loadFavoriteIds() {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function AdminTemplatePanel({
  userName,
  selectedCategory,
  onSelectCategory,
  onInsertTemplate,
}) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState('questions');
  const [searchText, setSearchText] = useState('');
  const [favoriteIds, setFavoriteIds] = useState(loadFavoriteIds);

  const toggleFavorite = (id) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const welcomeItems = useMemo(() => buildWelcomeTemplates(userName), [userName]);
  const categoryBlock =
    CATEGORY_QUESTIONS[selectedCategory] || CATEGORY_QUESTIONS['General PCOS Support'];

  const allSearchable = useMemo(() => {
    const list = [
      ...welcomeItems.map((t) => ({ ...t, group: 'Welcome' })),
      ...Object.entries(CATEGORY_QUESTIONS).flatMap(([cat, block]) =>
        block.questions.map((q) => ({ id: q.id, label: cat, text: q.text, group: 'Questions' }))
      ),
      ...QUICK_REPLIES.map((q) => ({ ...q, label: 'Quick Reply', group: 'Quick Replies' })),
      ...ESCALATION_TEMPLATES.map((t) => ({ ...t, group: 'Escalation' })),
      ...CLOSING_TEMPLATES.map((t) => ({ ...t, group: 'Closing' })),
    ];
    return list;
  }, [welcomeItems]);

  const query = searchText.trim().toLowerCase();
  const filteredSearch = useMemo(() => {
    if (!query) return [];
    return allSearchable.filter(
      (item) =>
        item.text.toLowerCase().includes(query) ||
        (item.label || '').toLowerCase().includes(query) ||
        item.group.toLowerCase().includes(query)
    );
  }, [allSearchable, query]);

  const favoriteItems = useMemo(
    () => allSearchable.filter((item) => favoriteIds.includes(item.id)),
    [allSearchable, favoriteIds]
  );

  const renderTemplateRow = (item) => {
    const isFav = favoriteIds.includes(item.id);
    return (
      <div
        key={item.id}
        className="history-item"
        style={{ alignItems: 'flex-start', gap: 8, padding: '8px 10px' }}
      >
        <button
          type="button"
          style={{ flex: 1, textAlign: 'left', fontSize: '0.78rem', lineHeight: 1.4 }}
          onClick={() => onInsertTemplate(item.text)}
          title="Insert into message box (editable before sending)"
        >
          {item.label ? (
            <div style={{ fontWeight: 700, fontSize: '0.72rem', color: 'var(--primary)', marginBottom: 2 }}>
              {item.label}
            </div>
          ) : null}
          <span>{item.text}</span>
        </button>
        <button
          type="button"
          className="btn-ghost"
          style={{ padding: 4 }}
          onClick={() => toggleFavorite(item.id)}
          aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
          title={isFav ? 'Remove favorite' : 'Favorite template'}
        >
          <Star
            size={13}
            fill={isFav ? 'var(--champagne)' : 'none'}
            color={isFav ? 'var(--champagne)' : 'var(--text-muted)'}
          />
        </button>
      </div>
    );
  };

  return (
    <div
      style={{
        borderTop: '1px solid var(--border)',
        background: 'var(--surface)',
        padding: '8px 12px',
      }}
    >
      <div className="row-between">
        <button
          type="button"
          className="btn-ghost"
          style={{ padding: '4px 6px', fontWeight: 700, fontSize: '0.8rem' }}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <Sparkles size={14} color="var(--primary)" /> Conversation Templates
          {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
        <span className="muted-note" style={{ fontSize: '0.68rem' }}>
          Tap any template to insert &amp; edit before sending
        </span>
      </div>

      {open ? (
        <div className="stack-sm" style={{ marginTop: 8, maxHeight: 270, overflowY: 'auto' }}>
          <div className="row-center" style={{ gap: 8, flexWrap: 'wrap' }}>
            <select
              className="input-glass"
              style={{ flex: 1, minWidth: 180, padding: '6px 10px', fontSize: '0.76rem' }}
              value={selectedCategory}
              onChange={(e) => onSelectCategory(e.target.value)}
              aria-label="Template category"
            >
              {SUPPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div style={{ position: 'relative', flex: 1, minWidth: 160 }}>
              <Search
                size={13}
                color="var(--text-muted)"
                style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                className="input-glass"
                style={{ padding: '6px 10px 6px 28px', fontSize: '0.76rem' }}
                placeholder="Search templates..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
          </div>

          {!query ? (
            <div className="row-center" style={{ flexWrap: 'wrap', gap: 5 }}>
              {[
                { id: 'welcome', label: 'Welcome' },
                { id: 'questions', label: 'Questions' },
                { id: 'quick', label: 'Quick Replies' },
                { id: 'escalation', label: 'Escalation' },
                { id: 'closing', label: 'Closing' },
                { id: 'favorites', label: `Favorites (${favoriteItems.length})` },
                { id: 'guide', label: 'Guide' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`filter-chip ${section === tab.id ? 'active' : ''}`}
                  style={{ padding: '4px 9px', fontSize: '0.71rem' }}
                  onClick={() => setSection(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          {query ? (
            <div className="stack-sm">
              {filteredSearch.length > 0 ? (
                filteredSearch.map(renderTemplateRow)
              ) : (
                <p className="muted-note">No templates match &ldquo;{searchText}&rdquo;.</p>
              )}
            </div>
          ) : null}

          {!query && section === 'welcome' ? (
            <div className="stack-sm">{welcomeItems.map(renderTemplateRow)}</div>
          ) : null}

          {!query && section === 'questions' ? (
            <div className="stack-sm">
              {categoryBlock.guidance ? (
                <p
                  className="muted-note"
                  style={{
                    fontSize: '0.71rem',
                    padding: '6px 9px',
                    borderRadius: 10,
                    background: 'var(--champagne-soft)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {categoryBlock.guidance}
                </p>
              ) : null}
              {categoryBlock.questions.map((q) =>
                renderTemplateRow({ id: q.id, text: q.text })
              )}
            </div>
          ) : null}

          {!query && section === 'quick' ? (
            <div className="row-center" style={{ flexWrap: 'wrap', gap: 6 }}>
              {QUICK_REPLIES.map((qr) => (
                <button
                  key={qr.id}
                  type="button"
                  className="filter-chip"
                  style={{ fontSize: '0.73rem', textAlign: 'left' }}
                  onClick={() => onInsertTemplate(qr.text)}
                >
                  {qr.text}
                </button>
              ))}
            </div>
          ) : null}

          {!query && section === 'escalation' ? (
            <div className="stack-sm">
              <div className="muted-note" style={{ fontSize: '0.7rem' }}>
                <AlertTriangle size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Never diagnose, prescribe, or ask for passwords/OTPs/payment cards.
              </div>
              {ESCALATION_TEMPLATES.map(renderTemplateRow)}
            </div>
          ) : null}

          {!query && section === 'closing' ? (
            <div className="stack-sm">
              <div className="muted-note" style={{ fontSize: '0.7rem' }}>
                <CheckCircle2 size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Confirm resolution politely before marking Resolved or Closed.
              </div>
              {CLOSING_TEMPLATES.map(renderTemplateRow)}
            </div>
          ) : null}

          {!query && section === 'favorites' ? (
            <div className="stack-sm">
              {favoriteItems.length > 0 ? (
                favoriteItems.map(renderTemplateRow)
              ) : (
                <p className="muted-note">Tap the star icon on any template to save favorites.</p>
              )}
            </div>
          ) : null}

          {!query && section === 'guide' ? (
            <div className="stack-sm">
              {CONVERSATION_GUIDE_STEPS.map((s) => (
                <div key={s.step} className="history-item" style={{ padding: '6px 10px' }}>
                  <span style={{ fontSize: '0.75rem' }}>
                    <strong>
                      Step {s.step} — {s.title}:
                    </strong>{' '}
                    {s.detail}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
