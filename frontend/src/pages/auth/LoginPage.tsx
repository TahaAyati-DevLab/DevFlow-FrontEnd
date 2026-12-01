import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { PasswordInput } from '../../components/auth/PasswordInput';

const MAIL_ICON = <Mail size={17} />;

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
  };

  const footer = useMemo(
    () => (
      <>
        Don&apos;t have an account? <Link to="/register">Create account</Link>
      </>
    ),
    []
  );

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your DevFlow workspace"
      footer={footer}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <AuthInput
          id="login-email"
          name="email"
          type="email"
          label="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          icon={MAIL_ICON}
          autoComplete="email"
          disabled
        />

        <PasswordInput
          id="login-password"
          name="password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          disabled
        />

        <div className="auth-options-row">
          <label className="auth-checkbox-label" htmlFor="remember-me">
            <input
              id="remember-me"
              type="checkbox"
              className="auth-checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled
            />
            <span>Remember me</span>
          </label>

          <button
            type="button"
            className="auth-link-btn"
            disabled
          >
            Forgot password?
          </button>
        </div>

        <button type="submit" className="auth-submit-btn" disabled>
          <span>Sign in</span>
        </button>
      </form>
    </AuthLayout>
  );
}
