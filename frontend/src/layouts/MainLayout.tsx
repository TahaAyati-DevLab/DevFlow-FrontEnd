import { useCallback, useState, type ReactNode } from 'react';
import { Navbar } from '../components/layout/Navbar';
import { Sidebar } from '../components/layout/Sidebar';
import '../styles/layout.css';

interface MainLayoutProps {
  title?: string;
  children?: ReactNode;
}

/**
 * Application shell combining the collapsible Sidebar and responsive Navbar.
 */
export function MainLayout({ title = 'Dashboard', children }: MainLayoutProps) {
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

  return (
    <div className="df-shell">
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={handleToggleCollapse}
        onCloseMobile={handleCloseMobile}
      />

      <div className="df-shell-main">
        <Navbar
          title={title}
          onMenuToggle={handleToggleMobile}
          hasSidebar
        />

        <main className="df-shell-content">
          {children ?? (
            <section className="df-dashboard-overview">
              <h2 className="df-section-heading">Your Projects</h2>
              <div className="df-stats-grid">
                <div className="df-stat-card">
                  <span className="df-stat-value">12</span>
                  <span className="df-stat-label">Total Projects</span>
                </div>
                <div className="df-stat-card">
                  <span className="df-stat-value">48</span>
                  <span className="df-stat-label">Completed Tasks</span>
                </div>
                <div className="df-stat-card">
                  <span className="df-stat-value">8</span>
                  <span className="df-stat-label">Team Members</span>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
