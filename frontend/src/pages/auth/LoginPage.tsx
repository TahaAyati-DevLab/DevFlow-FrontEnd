import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, Mail } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { usePreferences } from '../../context/preferencesContext';
import { loginUser, parseBackendError } from '../../services/authService';
import {
  clearTransientLoginMessage,
  setTransientLoginMessage,
} from '../../utils/transientAuthNotice';

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

const MAIL_ICON = <Mail size={17} />;

export function LoginPage() {
  const navigate = useNavigate();
  const { t } = usePreferences();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    document.title = `DevFlow — ${t.auth.signIn}`;
    clearTransientLoginMessage();
  }, [t.auth.signIn]);

  const handleEmailChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setFieldErrors((prev) => (prev.email ? { ...prev, email: undefined } : prev));
    setRequestError(null);
  }, []);

  const handlePasswordChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    setFieldErrors((prev) => (prev.password ? { ...prev, password: undefined } : prev));
    setRequestError(null);
  }, []);

  const isFormFilled = email.trim().length > 0 && password.length > 0;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingRef.current || isLoading || !isFormFilled) return;

    setRequestError(null);
    setFieldErrors({});
    isSubmittingRef.current = true;
    setIsLoading(true);

    try {
      const data = await loginUser({
        email,
        password,
      });

      setTransientLoginMessage(data.message?.trim() || t.states.welcomeBackFallback);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      const parsed = parseBackendError(error);
      const nextFieldErrors: LoginFieldErrors = {
        email: parsed.fieldErrors.email,
        password: parsed.fieldErrors.password,
      };

      const hasFieldErrors = Object.values(nextFieldErrors).some(Boolean);
      if (hasFieldErrors) {
        setFieldErrors(nextFieldErrors);
        return;
      }

      if (parsed.hasServerMessage && parsed.message) {
        setRequestError(parsed.message);
        return;
      }

      if (parsed.statusCode && parsed.statusCode >= 500) {
        setRequestError(t.auth.unexpectedServerError);
        return;
      }

      setRequestError(parsed.message || t.auth.serverConnectError);
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  const footer = useMemo(
    () => (
      <>
        {t.auth.noAccount} <Link to="/register">{t.auth.createAccountLink}</Link>
      </>
    ),
    [t.auth.createAccountLink, t.auth.noAccount]
  );

  return (
    <AuthLayout
      title={t.auth.loginTitle}
      subtitle={t.auth.loginSubtitle}
      footer={footer}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <AuthInput
          id="login-email"
          name="email"
          type="email"
          label={t.auth.emailLabel}
          value={email}
          onChange={handleEmailChange}
          placeholder={t.auth.emailPlaceholder}
          icon={MAIL_ICON}
          error={fieldErrors.email}
          autoComplete="email"
          disabled={isLoading}
        />

        <PasswordInput
          id="login-password"
          name="password"
          label={t.auth.passwordLabel}
          value={password}
          onChange={handlePasswordChange}
          error={fieldErrors.password}
          autoComplete="current-password"
          disabled={isLoading}
        />

        <button
          type="submit"
          className="auth-submit-btn cr-btn-primary"
          disabled={isLoading || !isFormFilled}
          aria-busy={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 size={18} className="auth-spinner" aria-hidden="true" />
              <span>{t.auth.signingIn}</span>
            </>
          ) : (
            <span>{t.auth.signIn}</span>
          )}
        </button>

        {requestError && (
          <span className="auth-field-error" role="alert">
            <AlertCircle size={13} aria-hidden="true" />
            <span>{requestError}</span>
          </span>
        )}
      </form>
    </AuthLayout>
  );
}
