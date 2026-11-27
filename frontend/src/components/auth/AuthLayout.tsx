import { memo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Workflow } from 'lucide-react';
import '../../styles/auth.css';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  hint?: ReactNode;
}

/**
 * Shared dark-mode authentication layout with centered card and DevFlow branding.
 */
export const AuthLayout = memo(function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  hint,
}: AuthLayoutProps) {
  return (
    <main className="auth-page">
      <div className="auth-container">
        <section className="auth-card" aria-labelledby="auth-heading">
          <header className="auth-brand">
            <Link to="/login" className="auth-logo" aria-label="DevFlow home">
              <span className="auth-logo-mark" aria-hidden="true">
                <Workflow size={19} strokeWidth={2.2} />
              </span>
              <span className="auth-logo-text">
                DevFlow<span className="auth-logo-accent">/</span>
              </span>
            </Link>
            <h1 id="auth-heading" className="auth-title">
              {title}
            </h1>
            <p className="auth-subtitle">{subtitle}</p>
          </header>

          {children}

          {footer && <footer className="auth-footer">{footer}</footer>}
        </section>

        {hint && <div className="auth-demo-hint">{hint}</div>}
      </div>
    </main>
  );
});
