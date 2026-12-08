import { Home, Utensils, Sparkles, Activity, User, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { BrandLogoMark } from './WellnessIllustrations';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'meals', label: 'Meals', icon: Utensils },
  { id: 'yoga', label: 'Yoga', icon: Sparkles },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'profile', label: 'Profile', icon: User },
];

export function IOSBottomNavigation({ activeTab, onNavigate }) {
  return (
    <div className="bottom-nav-wrap">
      <nav className="bottom-nav" aria-label="Mobile bottom navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={19} strokeWidth={isActive ? 2.3 : 1.9} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function IOSSidebar({
  activeTab,
  onNavigate,
  collapsed,
  onToggleCollapse,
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

      <nav className="ios-sidebar-nav">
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
              <Icon size={19} strokeWidth={isActive ? 2.3 : 1.9} />
              {!collapsed ? <span>{item.label}</span> : null}
            </button>
          );
        })}
      </nav>

      {!collapsed ? (
        <div className="ios-sidebar-footer muted-note">
          Apple-inspired liquid-glass wellness • Local &amp; Private
        </div>
      ) : null}
    </aside>
  );
}

export default function IOSNavigation({
  activeTab,
  onNavigate,
  sidebarCollapsed,
  onToggleSidebar,
}) {
  return (
    <>
      <IOSSidebar
        activeTab={activeTab}
        onNavigate={onNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={onToggleSidebar}
      />
      <IOSBottomNavigation activeTab={activeTab} onNavigate={onNavigate} />
    </>
  );
}
