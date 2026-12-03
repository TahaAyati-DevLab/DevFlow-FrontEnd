import { useCallback, useState, type ReactNode } from 'react';
import { Navbar } from '../components/layout/Navbar';
import { Sidebar } from '../components/layout/Sidebar';
import type { DashboardSection, UserProfile } from '../types/dashboard';
import '../styles/layout.css';

interface MainLayoutProps {
  title?: string;
  activeSection?: DashboardSection;
  onSelectSection?: (section: DashboardSection) => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  onCreateProject?: () => void;
  user?: UserProfile | null;
  children?: ReactNode;
}

/**
 * Application shell combining the collapsible Sidebar and responsive Navbar.
 */
export function MainLayout({
  title = 'Dashboard',
  activeSection = 'overview',
  onSelectSection,
  searchQuery = '',
  onSearchChange,
  onCreateProject,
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

  return (
    <div className="df-shell">
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        activeSection={activeSection}
        onSelectSection={handleSectionSelect}
        onToggleCollapse={handleToggleCollapse}
        onCloseMobile={handleCloseMobile}
        user={user}
      />

      <div className="df-shell-main">
        <Navbar
          title={title}
          onMenuToggle={handleToggleMobile}
          hasSidebar
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onCreateProject={onCreateProject}
          user={user}
        />

        <main className="df-shell-content">{children}</main>
      </div>
    </div>
  );
}
