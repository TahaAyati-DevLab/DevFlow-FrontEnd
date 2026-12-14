import { memo, useCallback, useMemo, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { endAuthenticatedSession } from '../../services/tokenRefreshService';
import type { DashboardSection, UserProfile } from '../../types/dashboard';
import { clearTransientLoginMessage } from '../../utils/transientAuthNotice';
import { getInitials } from '../../utils/userDisplay';
import { DevFlowLogo } from '../common/DevFlowLogo';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  onCloseMobile: () => void;
  user?: UserProfile | null;
}

const NAV_ITEMS: Array<{
  id: DashboardSection;
  labelKey: 'dashboard' | 'projects' | 'categories' | 'tasks' | 'team' | 'settings';
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', labelKey: 'dashboard', icon: LayoutDashboard },
  { id: 'projects', labelKey: 'projects', icon: FolderKanban },
  { id: 'categories', labelKey: 'categories', icon: Layers },
  { id: 'tasks', labelKey: 'tasks', icon: CheckSquare },
  { id: 'team', labelKey: 'team', icon: Users },
  { id: 'settings', labelKey: 'settings', icon: Settings },
];

/**
 * Fixed collapsible application sidebar with DevFlow branding and localized navigation.
 */
export const Sidebar = memo(function Sidebar({
  collapsed,
  mobileOpen,
  activeSection,
  onSelectSection,
  onCloseMobile,
  user,
}: SidebarProps) {
  const { t } = usePreferences();

  const { displayName, initials, secondaryLabel } = useMemo(() => {
    const resolvedName = user
      ? user.name?.trim() || user.username?.trim() || user.email?.trim() || ''
      : '';
    const resolvedInitials = resolvedName ? getInitials(resolvedName) : '';
    const resolvedSecondary = user?.username?.trim()
      ? `@${user.username.trim()}`
      : user?.name?.trim() && user?.email?.trim()
        ? user.email.trim()
        : undefined;

    return {
      displayName: resolvedName,
      initials: resolvedInitials,
      secondaryLabel: resolvedSecondary,
    };
  }, [user]);

  const handleNavClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const section = event.currentTarget.dataset.section as DashboardSection | undefined;
      if (!section) return;
      onSelectSection(section);
      onCloseMobile();
    },
    [onCloseMobile, onSelectSection]
  );

  const handleSignOutClick = useCallback(() => {
    endAuthenticatedSession();
    clearTransientLoginMessage();
  }, []);

  return (
    <>
      <div
        className={`df-sidebar-backdrop${mobileOpen ? ' df-sidebar-backdrop--open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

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
          <DevFlowLogo to="/dashboard" size="md" variant="full" showSlash />

          <button
            type="button"
            className="df-sidebar-close-btn cr-control"
            onClick={onCloseMobile}
            aria-label={t.nav.closeMenu}
            title={t.nav.closeMenu}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className="df-sidebar-nav">
          <span className="df-sidebar-group-label">
            <span className="df-sidebar-group-diamond" aria-hidden="true" />
            <span>{t.nav.workspaceGroup}</span>
          </span>
          {NAV_ITEMS.map(({ id, labelKey, icon: Icon }) => {
            const label = t.nav[labelKey];
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                data-section={id}
                className={`df-sidebar-link${isActive ? ' df-sidebar-link--active' : ''}`}
                onClick={handleNavClick}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? label : undefined}
              >
                <Icon size={18} className="df-sidebar-link-icon" aria-hidden="true" />
                <span className="df-sidebar-link-label">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="df-sidebar-footer">
          {user && displayName && (
            <div
              className="df-sidebar-user cr-surface-recessed"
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
              <div className="df-sidebar-user-info">
                <span className="df-sidebar-user-name">
                  <bdi>{displayName}</bdi>
                </span>
                {secondaryLabel && (
                  <span className="df-sidebar-user-role">
                    <bdi dir="ltr">{secondaryLabel}</bdi>
                  </span>
                )}
              </div>
            </div>
          )}

          <Link
            to="/login"
            className="df-sidebar-signout"
            title={t.nav.signOut}
            aria-label={t.nav.signOut}
            onClick={handleSignOutClick}
          >
            <LogOut size={16} className="df-sidebar-signout-icon" aria-hidden="true" />
            <span className="df-sidebar-signout-label">{t.nav.signOut}</span>
          </Link>
        </div>
      </aside>
    </>
  );
});
