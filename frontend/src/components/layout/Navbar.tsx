import { memo, useCallback, useRef, type ChangeEvent } from 'react';
import {
  Bell,
  ChevronsLeft,
  ChevronsRight,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { DevFlowLogo } from '../common/DevFlowLogo';
import { CreateMenu } from './CreateMenu';

interface NavbarProps {
  title?: string;
  onMenuToggle?: () => void;
  hasSidebar?: boolean;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  onCreateProject?: () => void;
  onNewProject?: () => void;
  onNewCategory?: () => void;
  onNewTask?: () => void;
}

/**
 * Fixed top navigation bar with sidebar toggle, search field, icon-only Create menu, and notifications.
 */
export const Navbar = memo(function Navbar({
  title,
  onMenuToggle,
  hasSidebar = true,
  sidebarCollapsed = false,
  onToggleSidebar,
  searchQuery = '',
  onSearchChange,
  onCreateProject,
  onNewProject,
  onNewCategory,
  onNewTask,
}: NavbarProps) {
  const { t, isRtl } = usePreferences();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onSearchChange?.(e.target.value);
    },
    [onSearchChange]
  );

  const handleClearSearch = useCallback(() => {
    onSearchChange?.('');
    searchInputRef.current?.focus();
  }, [onSearchChange]);

  const resolvedTitle = title ?? t.nav.dashboard;
  const toggleLabel = sidebarCollapsed ? t.nav.expandSidebar : t.nav.collapseSidebar;
  const ToggleIcon = isRtl ? ChevronsRight : ChevronsLeft;
  const hasSearchValue = searchQuery.length > 0;

  return (
    <header className="df-navbar">
      <div className="df-navbar-left">
        {onMenuToggle && (
          <button
            type="button"
            className="df-navbar-menu-btn"
            onClick={onMenuToggle}
            aria-label={t.nav.openMenu}
            title={t.nav.openMenu}
          >
            <Menu size={19} aria-hidden="true" />
          </button>
        )}

        {onToggleSidebar && (
          <button
            type="button"
            className="df-navbar-sidebar-toggle"
            onClick={onToggleSidebar}
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={!sidebarCollapsed}
          >
            <ToggleIcon
              size={17}
              className={`df-navbar-sidebar-toggle-icon${
                sidebarCollapsed ? ' df-navbar-sidebar-toggle-icon--collapsed' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        )}

        <div
          className={
            hasSidebar ? 'df-navbar-brand df-navbar-brand--mobile-only' : 'df-navbar-brand'
          }
        >
          <DevFlowLogo to="/dashboard" size="sm" responsiveIconOnly />
        </div>

        <h1 className="df-navbar-title">{resolvedTitle}</h1>
      </div>

      <div className="df-navbar-right">
        {onSearchChange && (
          <div
            className={`df-navbar-search${hasSearchValue ? ' df-navbar-search--has-value' : ''}`}
          >
            <Search size={15} className="df-navbar-search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              className="df-navbar-search-input"
              placeholder={t.navbar.searchPlaceholder}
              value={searchQuery}
              onChange={handleInputChange}
              aria-label={t.navbar.searchAriaLabel}
            />
            {hasSearchValue && (
              <button
                type="button"
                className="df-navbar-search-clear"
                onClick={handleClearSearch}
                aria-label={t.navbar.clearSearch}
                title={t.navbar.clearSearch}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <CreateMenu
          onNewProject={onNewProject ?? onCreateProject}
          onNewCategory={onNewCategory}
          onNewTask={onNewTask}
        />

        <button
          type="button"
          className="df-navbar-icon-btn"
          aria-label={t.navbar.notifications}
          title={t.navbar.notifications}
        >
          <Bell size={17} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
});
