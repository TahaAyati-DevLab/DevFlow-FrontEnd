import { memo, type ReactNode } from 'react';
import { AmbientOrbs } from '../common/AmbientOrbs';
import { DevFlowLogo } from '../common/DevFlowLogo';
import '../../styles/auth.css';

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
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
      <AmbientOrbs />
      <div className="auth-container">
        <section className="auth-card" aria-labelledby="auth-heading">
          <header className="auth-brand">
            <DevFlowLogo to="/login" size="lg" showSlash className="auth-logo" />
            <h1 id="auth-heading" className="auth-title">
              {title}
            </h1>
            {subtitle && <p className="auth-subtitle">{subtitle}</p>}
          </header>

          {children}

          {footer && <footer className="auth-footer">{footer}</footer>}
        </section>

        {hint && <div className="auth-demo-hint">{hint}</div>}
      </div>
    </main>
  );
});
