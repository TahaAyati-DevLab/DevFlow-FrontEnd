import { memo } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Users,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { DevFlowLogo } from '../common/DevFlowLogo';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Projects', to: '/dashboard#projects', icon: FolderKanban },
  { label: 'Tasks', to: '/dashboard#tasks', icon: CheckSquare },
  { label: 'Team', to: '/dashboard#team', icon: Users },
  { label: 'Settings', to: '/dashboard#settings', icon: Settings },
];

/**
 * Collapsible application sidebar with DevFlow branding.
 * Uses the icon-only logo when collapsed to fit limited space.
 */
export const Sidebar = memo(function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {mobileOpen && (
        <div
          className="df-sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={[
          'df-sidebar',
          collapsed ? 'df-sidebar--collapsed' : '',
          mobileOpen ? 'df-sidebar--mobile-open' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label="Sidebar navigation"
      >
        <div className="df-sidebar-header">
          <DevFlowLogo
            to="/dashboard"
            size="md"
            variant={collapsed ? 'icon' : 'full'}
            showSlash={!collapsed}
          />

          <button
            type="button"
            className="df-sidebar-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="df-sidebar-close-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className="df-sidebar-nav">
          {NAV_ITEMS.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={label}
              to={to}
              end={to === '/dashboard'}
              className={({ isActive }) =>
                `df-sidebar-link${isActive && to === '/dashboard' ? ' df-sidebar-link--active' : ''}`
              }
              onClick={onCloseMobile}
              title={collapsed ? label : undefined}
            >
              <Icon size={18} className="df-sidebar-link-icon" aria-hidden="true" />
              {!collapsed && <span className="df-sidebar-link-label">{label}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
});
