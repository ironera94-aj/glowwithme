import { useState, useEffect } from 'react';
import {
  Home,
  CalendarHeart,
  Stethoscope,
  Smile,
  MoonStar,
  Utensils,
  Sparkles,
  Activity,
  Headset,
  User,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
} from 'lucide-react';
import { BrandLogoMark } from './WellnessIllustrations';
import IOSModal from './IOSModal';

const NAV_ITEMS = [
  { id: 'home', label: 'Dashboard', icon: Home },
  { id: 'cycle', label: 'Cycle Calendar', icon: CalendarHeart },
  { id: 'symptoms', label: 'Symptoms', icon: Stethoscope },
  { id: 'mood', label: 'Mood', icon: Smile },
  { id: 'sleep', label: 'Sleep', icon: MoonStar },
  { id: 'meals', label: 'Meals', icon: Utensils },
  { id: 'yoga', label: 'Yoga', icon: Sparkles },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'support', label: 'Support Center', icon: Headset },
  { id: 'profile', label: 'Profile', icon: User },
];

const MOBILE_PRIMARY_IDS = ['home', 'cycle', 'symptoms', 'meals'];

export function IOSBottomNavigation({ activeTab, onNavigate, hideMobileNav = false }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const isTextInput = (el) => {
      if (!el || !el.tagName) return false;
      const tag = el.tagName.toUpperCase();
      if (tag === 'TEXTAREA' || el.isContentEditable) return true;
      if (tag === 'INPUT') {
        const type = (el.getAttribute('type') || 'text').toLowerCase();
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file'].includes(type);
      }
      return false;
    };

    const handleFocusIn = (e) => {
      if (isTextInput(e.target)) {
        setKeyboardOpen(true);
      }
    };

    const handleFocusOut = () => {
      window.setTimeout(() => {
        if (!isTextInput(document.activeElement)) {
          setKeyboardOpen(false);
        }
      }, 60);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  const primaryItems = NAV_ITEMS.filter((item) => MOBILE_PRIMARY_IDS.includes(item.id));
  const secondaryItems = NAV_ITEMS.filter((item) => !MOBILE_PRIMARY_IDS.includes(item.id));
  const isSecondaryActive = secondaryItems.some((item) => item.id === activeTab);

  if (hideMobileNav || keyboardOpen) {
    return null;
  }

  return (
    <>
      <div className="bottom-nav-wrap">
        <nav className="bottom-nav" aria-label="Mobile bottom navigation">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setDrawerOpen(false);
                  onNavigate(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={18} strokeWidth={isActive ? 2.3 : 1.9} />
                <span>{item.id === 'cycle' ? 'Cycle' : item.id === 'home' ? 'Home' : item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            className={`nav-item ${isSecondaryActive || drawerOpen ? 'active' : ''}`}
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-label="Open more wellness sections"
          >
            <Menu size={18} />
            <span>More</span>
          </button>
        </nav>
      </div>

      <IOSModal
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="More Wellness Tools"
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 10,
          }}
        >
          {secondaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="history-item"
                style={{
                  justifyContent: 'flex-start',
                  borderColor: isActive ? 'var(--primary)' : 'var(--border)',
                  background: isActive ? 'var(--champagne-soft)' : 'var(--surface)',
                  padding: '12px 14px',
                }}
                onClick={() => {
                  setDrawerOpen(false);
                  onNavigate(item.id);
                }}
              >
                <Icon size={18} color={isActive ? 'var(--primary)' : 'var(--text-secondary)'} />
                <span style={{ fontWeight: 600 }}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </IOSModal>
    </>
  );
}

export function IOSSidebar({
  activeTab,
  onNavigate,
  collapsed,
  onToggleCollapse,
  onLogout,
}) {
  return (
    <aside
      className={`ios-sidebar ${collapsed ? 'collapsed' : ''}`}
      aria-label="Desktop and tablet sidebar navigation"
    >
      <div className="ios-sidebar-top">
        <button
          type="button"
          className="row-center"
          style={{ gap: 10, minWidth: 0, textAlign: 'left' }}
          onClick={() => onNavigate('home')}
          aria-label="Go to GlowWithMe home"
        >
          <BrandLogoMark size={30} />
          {!collapsed ? (
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', lineHeight: 1.15 }}>
                GlowWithMe
              </div>
              <div className="muted-note" style={{ fontSize: '0.68rem', lineHeight: 1.15 }}>
                Bloom into balance.
              </div>
            </div>
          ) : null}
        </button>

        <button
          type="button"
          className="ios-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      <nav className="ios-sidebar-nav" style={{ overflowY: 'auto' }}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`ios-sidebar-item ${isActive ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
            >
              <Icon size={18} strokeWidth={isActive ? 2.3 : 1.9} />
              {!collapsed ? <span>{item.label}</span> : null}
            </button>
          );
        })}
      </nav>

      <div className="stack-sm">
        {onLogout ? (
          <button
            type="button"
            className="ios-sidebar-item"
            style={{ color: 'var(--danger-text)' }}
            onClick={onLogout}
            title={collapsed ? 'Log Out' : undefined}
          >
            <LogOut size={18} />
            {!collapsed ? <span>Log Out</span> : null}
          </button>
        ) : null}
        {!collapsed ? (
          <div className="ios-sidebar-footer muted-note">
            Apple-inspired liquid-glass wellness • Local &amp; Private
          </div>
        ) : null}
      </div>
    </aside>
  );
}

export default function IOSNavigation({
  activeTab,
  onNavigate,
  sidebarCollapsed,
  onToggleSidebar,
  onLogout,
  hideMobileNav = false,
}) {
  return (
    <>
      <IOSSidebar
        activeTab={activeTab}
        onNavigate={onNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={onToggleSidebar}
        onLogout={onLogout}
      />
      <IOSBottomNavigation
        activeTab={activeTab}
        onNavigate={onNavigate}
        hideMobileNav={hideMobileNav}
      />
    </>
  );
}
