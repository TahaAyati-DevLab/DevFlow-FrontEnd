import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Menu, LogIn } from 'lucide-react';
import { DevFlowLogo } from '../common/DevFlowLogo';

interface NavbarProps {
  title?: string;
  onMenuToggle?: () => void;
  /** When true, hides the logo on desktop where the Sidebar already displays it. */
  hasSidebar?: boolean;
}

/**
 * Top navigation bar with responsive DevFlow branding and mobile menu trigger.
 */
export const Navbar = memo(function Navbar({
  title = 'Dashboard',
  onMenuToggle,
  hasSidebar = true,
}: NavbarProps) {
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
        <Link to="/login" className="df-navbar-auth-link">
          <LogIn size={16} aria-hidden="true" />
          <span>Sign in</span>
        </Link>
      </div>
    </header>
  );
});
