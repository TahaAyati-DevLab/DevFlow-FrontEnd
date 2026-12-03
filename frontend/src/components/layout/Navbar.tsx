import { memo, type ChangeEvent } from 'react';
import { Menu, Search, Plus, Bell } from 'lucide-react';
import { DevFlowLogo } from '../common/DevFlowLogo';
import type { UserProfile } from '../../types/dashboard';
import { getInitials } from '../../utils/userDisplay';

interface NavbarProps {
  title?: string;
  onMenuToggle?: () => void;
  hasSidebar?: boolean;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  onCreateProject?: () => void;
  user?: UserProfile | null;
}

/**
 * Top navigation bar with responsive DevFlow branding, search, and quick actions.
 */
export const Navbar = memo(function Navbar({
  title = 'Dashboard',
  onMenuToggle,
  hasSidebar = true,
  searchQuery = '',
  onSearchChange,
  onCreateProject,
  user,
}: NavbarProps) {
  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    onSearchChange?.(e.target.value);
  };

  const displayName = user
    ? user.name?.trim() || user.username?.trim() || user.email?.trim() || ''
    : '';
  const initials = displayName ? getInitials(displayName) : '';
  const avatarTitle = user && displayName
    ? user.username?.trim()
      ? `${displayName} (@${user.username.trim()})`
      : displayName
    : undefined;

  return (
    <header className="df-navbar">
      <div className="df-navbar-left">
        {onMenuToggle && (
          <button
            type="button"
            className="df-navbar-menu-btn"
            onClick={onMenuToggle}
            aria-label="Toggle navigation menu"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        )}

        <div className={hasSidebar ? 'df-navbar-brand df-navbar-brand--mobile-only' : 'df-navbar-brand'}>
          <DevFlowLogo to="/dashboard" size="sm" responsiveIconOnly />
        </div>

        <h1 className="df-navbar-title">{title}</h1>
      </div>

      <div className="df-navbar-right">
        {onSearchChange && (
          <div className="df-navbar-search">
            <Search size={15} className="df-navbar-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="df-navbar-search-input"
              placeholder="Search projects or tasks..."
              value={searchQuery}
              onChange={handleInputChange}
              aria-label="Search projects or tasks"
            />
          </div>
        )}

        {onCreateProject && (
          <button
            type="button"
            className="df-navbar-primary-btn"
            onClick={onCreateProject}
          >
            <Plus size={16} aria-hidden="true" />
            <span className="df-navbar-primary-label">New Project</span>
          </button>
        )}

        <button
          type="button"
          className="df-navbar-icon-btn"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell size={17} aria-hidden="true" />
        </button>

        {user && displayName && (
          <div className="df-navbar-avatar" title={avatarTitle}>
            <span>{initials}</span>
          </div>
        )}
      </div>
    </header>
  );
});
