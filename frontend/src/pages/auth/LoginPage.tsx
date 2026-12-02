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
import { loginUser, parseBackendError } from '../../services/authService';
import { extractNameFromWelcomeMessage, saveUserProfile } from '../../utils/userSession';

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

const MAIL_ICON = <Mail size={17} />;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLoginForm(email: string, password: string): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  }

  return errors;
}

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    document.title = 'DevFlow — Sign In';
  }, []);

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

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingRef.current || isLoading) return;

    setRequestError(null);

    const validationErrors = validateLoginForm(email, password);
    if (validationErrors.email || validationErrors.password) {
      setFieldErrors(validationErrors);
      return;
    }

    const trimmedEmail = email.trim();
    setFieldErrors({});
    isSubmittingRef.current = true;
    setIsLoading(true);

    try {
      const data = await loginUser({
        email: trimmedEmail,
        password,
      });

      const resolvedEmail = data.user?.email?.trim() || trimmedEmail;
      const resolvedName =
        data.user?.name?.trim() || extractNameFromWelcomeMessage(data.message);
      const sessionUser = saveUserProfile({
        email: resolvedEmail,
        ...(data.user?.id?.trim() ? { id: data.user.id.trim() } : {}),
        ...(resolvedName ? { name: resolvedName } : {}),
        ...(data.user?.username?.trim() ? { username: data.user.username.trim() } : {}),
      });

      navigate('/dashboard', {
        replace: true,
        state: {
          user: sessionUser,
          statusMessage: data.message?.trim() || undefined,
        },
      });
    } catch (error) {
      const parsed = parseBackendError(error);
      const nextFieldErrors: LoginFieldErrors = {
        email: parsed.fieldErrors.email,
        password: parsed.fieldErrors.password,
      };

      if (nextFieldErrors.email || nextFieldErrors.password) {
        setFieldErrors(nextFieldErrors);
        return;
      }

      if (parsed.hasServerMessage && parsed.message) {
        setRequestError(parsed.message);
        return;
      }

      if (parsed.statusCode && parsed.statusCode >= 500) {
        setRequestError('An unexpected server error occurred. Please try again.');
        return;
      }

      setRequestError(
        parsed.message || 'Unable to connect to the server. Please try again.'
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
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

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={isLoading}
          aria-busy={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 size={18} className="auth-spinner" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign in</span>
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
