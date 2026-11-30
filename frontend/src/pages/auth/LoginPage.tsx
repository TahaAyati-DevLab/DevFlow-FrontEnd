import { useCallback, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Loader2, Mail } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { PasswordInput } from '../../components/auth/PasswordInput';

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

type StatusBanner =
  | { type: 'error' | 'success' | 'info'; message: string }
  | null;

const MAIL_ICON = <Mail size={17} />;

export function LoginPage() {
  const location = useLocation();
  const verificationSuccess = (
    location.state as { verificationSuccess?: string } | null
  )?.verificationSuccess;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<StatusBanner>(() =>
    verificationSuccess ? { type: 'success', message: verificationSuccess } : null
  );

  const handleEmailChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setFieldErrors((prev) => (prev.email ? { ...prev, email: undefined } : prev));
    setStatus(null);
  }, []);

  const handlePasswordChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    setFieldErrors((prev) => (prev.password ? { ...prev, password: undefined } : prev));
    setStatus(null);
  }, []);

  const handleRememberChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setRememberMe(e.target.checked);
  }, []);

  const handleForgotPassword = useCallback(() => {
    setStatus({
      type: 'info',
      message: 'Password reset is a UI preview only. No backend service is connected.',
    });
  }, []);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus(null);
    setFieldErrors({});
    setIsLoading(true);

    // Local mock submission: all input validation is delegated to the Backend
    window.setTimeout(() => {
      setIsLoading(false);

      if (email.trim().toLowerCase() === 'error@devflow.io') {
        setStatus({
          type: 'error',
          message: 'Invalid email or password. Please check your credentials and try again.',
        });
        return;
      }

      const displayEmail = email.trim() || 'guest';
      setStatus({
        type: 'success',
        message: `Submitted login for ${displayEmail} (Demo Mode — backend validation pending).`,
      });
    }, 600);
  };

  const footer = useMemo(
    () => (
      <>
        Don&apos;t have an account? <Link to="/register">Create account</Link>
      </>
    ),
    []
  );

  const hint = useMemo(
    () => (
      <>
        Demo error state: use <code>error@devflow.io</code> to preview a server error.
      </>
    ),
    []
  );

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your DevFlow workspace"
      footer={footer}
      hint={hint}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {status && (
          <div className={`auth-alert auth-alert--${status.type}`} role="alert">
            {status.type === 'error' && <AlertCircle size={17} aria-hidden="true" />}
            {status.type === 'success' && <CheckCircle2 size={17} aria-hidden="true" />}
            {status.type === 'info' && <Info size={17} aria-hidden="true" />}
            <span>{status.message}</span>
          </div>
        )}

        <AuthInput
          id="login-email"
          name="email"
          type="email"
          label="Email address"
          value={email}
          onChange={handleEmailChange}
          placeholder="you@company.com"
          icon={MAIL_ICON}
          error={fieldErrors.email}
          autoComplete="email"
          disabled={isLoading}
        />

        <PasswordInput
          id="login-password"
          name="password"
          label="Password"
          value={password}
          onChange={handlePasswordChange}
          error={fieldErrors.password}
          autoComplete="current-password"
          disabled={isLoading}
        />

        <div className="auth-options-row">
          <label className="auth-checkbox-label" htmlFor="remember-me">
            <input
              id="remember-me"
              type="checkbox"
              className="auth-checkbox"
              checked={rememberMe}
              onChange={handleRememberChange}
              disabled={isLoading}
            />
            <span>Remember me</span>
          </label>

          <button
            type="button"
            className="auth-link-btn"
            onClick={handleForgotPassword}
            disabled={isLoading}
          >
            Forgot password?
          </button>
        </div>

        <button type="submit" className="auth-submit-btn" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 size={18} className="auth-spinner" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
