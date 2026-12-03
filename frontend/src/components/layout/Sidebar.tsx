import { memo } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Users,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  LogOut,
} from 'lucide-react';
import { DevFlowLogo } from '../common/DevFlowLogo';
import type { DashboardSection, UserProfile } from '../../types/dashboard';
import { getInitials } from '../../utils/userDisplay';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  user?: UserProfile | null;
}

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

/**
 * Collapsible application sidebar with DevFlow branding and section navigation.
 */
export const Sidebar = memo(function Sidebar({
  collapsed,
  mobileOpen,
  activeSection,
  onSelectSection,
  onToggleCollapse,
  onCloseMobile,
  user,
}: SidebarProps) {
  const displayName = user
    ? user.name?.trim() || user.username?.trim() || user.email?.trim() || ''
    : '';
  const initials = displayName ? getInitials(displayName) : '';
  const secondaryLabel = user?.username?.trim()
    ? `@${user.username.trim()}`
    : user?.name?.trim() && user?.email?.trim()
      ? user.email.trim()
      : undefined;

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
          {!collapsed && <span className="df-sidebar-group-label">Workspace</span>}
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                className={`df-sidebar-link${isActive ? ' df-sidebar-link--active' : ''}`}
                onClick={() => {
                  onSelectSection(id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? label : undefined}
              >
                <Icon size={18} className="df-sidebar-link-icon" aria-hidden="true" />
                {!collapsed && <span className="df-sidebar-link-label">{label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="df-sidebar-footer">
          {user && displayName && (
            <div
              className="df-sidebar-user"
              title={
                collapsed
                  ? user.name && user.email
                    ? `${user.name} (${user.email})`
                    : displayName
                  : undefined
              }
            >
              <span className="df-sidebar-user-avatar" aria-hidden="true">
                {initials}
              </span>
              {!collapsed && (
                <div className="df-sidebar-user-info">
                  <span className="df-sidebar-user-name">{displayName}</span>
                  {secondaryLabel && (
                    <span className="df-sidebar-user-role">{secondaryLabel}</span>
                  )}
                </div>
              )}
            </div>
          )}

          <Link
            to="/login"
            className="df-sidebar-signout"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={16} aria-hidden="true" />
            {!collapsed && <span>Sign out</span>}
          </Link>
        </div>
      </aside>
    </>
  );
});
