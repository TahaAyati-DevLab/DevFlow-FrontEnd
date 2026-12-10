import { memo, useCallback, useEffect, useState, type ReactNode } from 'react';
import { CrystalBackground } from '../components/common/CrystalBackground';
import { Navbar } from '../components/layout/Navbar';
import { Sidebar } from '../components/layout/Sidebar';
import type { ActivityItem, DashboardSection, UserProfile } from '../types/dashboard';
import '../styles/layout.css';

interface MainLayoutProps {
  title?: string;
  activeSection?: DashboardSection;
  onSelectSection?: (section: DashboardSection) => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  onCreateProject?: () => void;
  onNewProject?: () => void;
  onNewCategory?: () => void;
  onNewTask?: () => void;
  activities?: ActivityItem[];
  user?: UserProfile | null;
  children?: ReactNode;
}

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

/**
 * Application shell with a fixed Sidebar, sticky Navbar, and independently scrolling content area.
 */
export const MainLayout = memo(function MainLayout({
  title,
  activeSection = 'overview',
  onSelectSection,
  searchQuery = '',
  onSearchChange,
  onCreateProject,
  onNewProject,
  onNewCategory,
  onNewTask,
  activities,
  user,
  children,
}: MainLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleToggleCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const handleToggleMobile = useCallback(() => {
    setMobileMenuOpen((prev) => !prev);
  }, []);

  const handleCloseMobile = useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  const handleSectionSelect = useCallback(
    (section: DashboardSection) => {
      onSelectSection?.(section);
    },
    [onSelectSection]
  );

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setMobileMenuOpen(false);
      }
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleViewportChange);
      return () => {
        mediaQuery.removeEventListener('change', handleViewportChange);
      };
    }

    return undefined;
  }, []);

  return (
    <div className="df-shell">
      <CrystalBackground />
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        activeSection={activeSection}
        onSelectSection={handleSectionSelect}
        onCloseMobile={handleCloseMobile}
        user={user}
      />

      <div className="df-shell-main">
        <Navbar
          title={title}
          onMenuToggle={handleToggleMobile}
          hasSidebar
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={handleToggleCollapse}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onCreateProject={onCreateProject}
          onNewProject={onNewProject}
          onNewCategory={onNewCategory}
          onNewTask={onNewTask}
          activities={activities}
        />

        <main className="df-shell-content">
          <div className="df-shell-inner">{children}</div>
        </main>
      </div>
    </div>
  );
});
