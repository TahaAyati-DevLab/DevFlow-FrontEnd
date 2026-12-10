import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  Bell,
  ChevronsLeft,
  ChevronsRight,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import type { ActivityItem } from '../../types/dashboard';
import { toLocalizedDigits } from '../../utils/formatLocale';
import { CrystalPrismMark } from '../common/CrystalGeometry';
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
  activities?: ActivityItem[];
}

/**
 * Top navigation bar with sidebar toggle, search field, icon-only Create menu, and notifications popover.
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
  activities = [],
}: NavbarProps) {
  const { language, t, isRtl } = usePreferences();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const notifyContainerRef = useRef<HTMLDivElement | null>(null);
  const [notifyOpen, setNotifyOpen] = useState(false);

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

  const handleToggleNotify = useCallback(() => {
    setNotifyOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!notifyOpen) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!notifyContainerRef.current?.contains(target)) {
        setNotifyOpen(false);
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifyOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [notifyOpen]);

  const resolvedTitle = title ?? t.nav.dashboard;
  const toggleLabel = sidebarCollapsed ? t.nav.expandSidebar : t.nav.collapseSidebar;
  const ToggleIcon = isRtl ? ChevronsRight : ChevronsLeft;
  const hasSearchValue = searchQuery.length > 0;
  const recentNotifications = activities.slice(0, 4);

  return (
    <header className="df-navbar">
      <div className="df-navbar-left">
        {onMenuToggle && (
          <button
            type="button"
            className="df-navbar-menu-btn cr-control"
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
            className="df-navbar-sidebar-toggle cr-control"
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

        <div className="df-navbar-title-group">
          <span className="df-navbar-title-accent" aria-hidden="true" />
          <h1 className="df-navbar-title">{resolvedTitle}</h1>
        </div>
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
              className="df-navbar-search-input cr-input"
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

        <div ref={notifyContainerRef} className="df-notify-menu">
          <button
            type="button"
            className={`df-navbar-icon-btn cr-control${
              notifyOpen ? ' df-navbar-icon-btn--active' : ''
            }`}
            onClick={handleToggleNotify}
            aria-label={t.navbar.notifications}
            title={t.navbar.notifications}
            aria-expanded={notifyOpen}
          >
            <Bell size={17} aria-hidden="true" />
            {recentNotifications.length > 0 && (
              <span className="df-notify-dot" aria-hidden="true" />
            )}
          </button>

          {notifyOpen && (
            <div
              className="df-notify-popover cr-surface-elevated"
              role="region"
              aria-label={t.navbar.notifications}
            >
              <div className="df-notify-header">
                <h2 className="df-notify-title">{t.navbar.recentNotifications}</h2>
              </div>

              {recentNotifications.length > 0 ? (
                <ul className="df-notify-list">
                  {recentNotifications.map((item) => (
                    <li key={item.id} className="df-notify-item cr-surface-recessed">
                      <div>
                        <strong>
                          <bdi>{item.actor}</bdi>
                        </strong>{' '}
                        <bdi>{item.action}</bdi>{' '}
                        <span>
                          <bdi>{item.target}</bdi>
                        </span>
                      </div>
                      <span className="df-notify-item-meta">
                        <bdi>{item.project}</bdi> ·{' '}
                        <bdi>{toLocalizedDigits(item.timestamp, language)}</bdi>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="df-notify-empty">
                  <CrystalPrismMark size={20} />
                  <span>{t.navbar.noNotifications}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
});
