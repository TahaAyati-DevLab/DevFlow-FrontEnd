import { useCallback, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  AtSign,
  CheckCircle2,
  Info,
  Loader2,
  Mail,
  User,
} from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { registerUser } from '../../services/authService';

interface RegisterFieldErrors {
  name?: string;
  username?: string;
  email?: string;
  password?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type StatusBanner =
  | { type: 'error' | 'success' | 'info'; message: string }
  | null;

interface ValidationIssue {
  field?: unknown;
  message?: unknown;
}

type RawFieldErrors = Record<string, string | string[] | undefined>;

function formatErrorsMessage(errors: unknown): string | undefined {
  if (typeof errors === 'string') {
    const trimmed = errors.trim();
    return trimmed || undefined;
  }

  if (Array.isArray(errors)) {
    const messages = errors
      .map((item) => {
        if (typeof item === 'string') {
          return item.trim();
        }
        if (item && typeof item === 'object') {
          const msg = (item as ValidationIssue).message;
          return typeof msg === 'string' ? msg.trim() : '';
        }
        return '';
      })
      .filter(Boolean);
    return messages.length > 0 ? messages.join(', ') : undefined;
  }

  if (errors && typeof errors === 'object') {
    const messages = Object.values(errors as RawFieldErrors)
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
    return messages.length > 0 ? messages.join(', ') : undefined;
  }

  return undefined;
}

function normalizeFieldErrors(errors: unknown): RegisterFieldErrors {
  if (!errors || typeof errors !== 'object') {
    return {};
  }

  const normalized: RegisterFieldErrors = {};

  if (Array.isArray(errors)) {
    for (const item of errors) {
      if (!item || typeof item !== 'object') continue;
      const { field, message } = item as ValidationIssue;
      if (typeof field === 'string' && typeof message === 'string') {
        const key = field.trim() as keyof RegisterFieldErrors;
        const msg = message.trim();
        if (key && msg && !normalized[key]) {
          normalized[key] = msg;
        }
      }
    }
    return normalized;
  }

  for (const [key, value] of Object.entries(errors as RawFieldErrors)) {
    const first = Array.isArray(value) ? value.find((v) => typeof v === 'string' && v.trim()) : value;
    if (typeof first === 'string' && first.trim()) {
      normalized[key as keyof RegisterFieldErrors] = first.trim();
    }
  }
  return normalized;
}

const USER_ICON = <User size={17} />;
const USERNAME_ICON = <AtSign size={17} />;
const MAIL_ICON = <Mail size={17} />;

export function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<StatusBanner>(null);

  const handleNameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
    setFieldErrors((prev) => (prev.name ? { ...prev, name: undefined } : prev));
    setStatus(null);
  }, []);

  const handleUsernameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setUsername(e.target.value);
    setFieldErrors((prev) => (prev.username ? { ...prev, username: undefined } : prev));
    setStatus(null);
  }, []);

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

  const validateStepOne = useCallback((): RegisterFieldErrors => {
    const errors: RegisterFieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    return errors;
  }, [email, password]);

  const validateStepTwo = useCallback((): RegisterFieldErrors => {
    const errors: RegisterFieldErrors = {};

    if (!name.trim()) {
      errors.name = 'Full name is required.';
    }

    if (!username.trim()) {
      errors.username = 'Username is required.';
    }

    return errors;
  }, [name, username]);

  const handleBackStep = useCallback(() => {
    setStatus(null);
    setFieldErrors({});
    setStep(1);
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;
    setStatus(null);

    if (step === 1) {
      const stepErrors = validateStepOne();
      if (Object.keys(stepErrors).length > 0) {
        setFieldErrors(stepErrors);
        return;
      }
      setFieldErrors({});
      setStep(2);
      return;
    }

    const stepErrors = validateStepTwo();
    if (Object.keys(stepErrors).length > 0) {
      setFieldErrors(stepErrors);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const data = await registerUser({
        name,
        username,
        email,
        password,
      });

      const registeredEmail =
        data?.user?.email?.trim() || data?.email?.trim() || email.trim();

      navigate('/verify-email', {
        state: {
          email: registeredEmail,
          message: data?.message,
        },
      });
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const responseData = error.response?.data as
          | { message?: string; errors?: unknown }
          | undefined;

        const normalizedErrors = normalizeFieldErrors(responseData?.errors);
        if (Object.keys(normalizedErrors).length > 0) {
          setFieldErrors(normalizedErrors);
          if (normalizedErrors.email || normalizedErrors.password) {
            setStep(1);
          }
          return;
        }

        const errorsMessage = formatErrorsMessage(responseData?.errors);

        setStatus({
          type: 'error',
          message:
            errorsMessage ||
            responseData?.message ||
            error.message ||
            'Unable to complete registration. Please try again.',
        });
      } else {
        setStatus({
          type: 'error',
          message: 'An unexpected error occurred. Please try again.',
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const footer = useMemo(
    () => (
      <>
        Already have an account? <Link to="/login">Sign in</Link>
      </>
    ),
    []
  );

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start managing projects and workflows with DevFlow"
      footer={footer}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-steps" aria-label={`Step ${step} of 2`}>
          <div className="auth-steps-meta">
            <span>Step {step} of 2</span>
            <span>{step === 1 ? 'Account credentials' : 'Profile details'}</span>
          </div>
          <div className="auth-step-bars" aria-hidden="true">
            <span className="auth-step-bar auth-step-bar--active" />
            <span className={`auth-step-bar${step === 2 ? ' auth-step-bar--active' : ''}`} />
          </div>
        </div>

        {status && (
          <div className={`auth-alert auth-alert--${status.type}`} role="alert">
            {status.type === 'error' && <AlertCircle size={17} aria-hidden="true" />}
            {status.type === 'success' && <CheckCircle2 size={17} aria-hidden="true" />}
            {status.type === 'info' && <Info size={17} aria-hidden="true" />}
            <span>{status.message}</span>
          </div>
        )}

        {step === 1 ? (
          <>
            <AuthInput
              id="register-email"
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
              id="register-password"
              name="password"
              label="Password"
              value={password}
              onChange={handlePasswordChange}
              placeholder="Enter your password"
              error={fieldErrors.password}
              autoComplete="new-password"
              disabled={isLoading}
            />

            <button type="submit" className="auth-submit-btn" disabled={isLoading}>
              <span>Continue</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <AuthInput
              id="register-name"
              name="name"
              type="text"
              label="Full name"
              value={name}
              onChange={handleNameChange}
              placeholder="Alex Morgan"
              icon={USER_ICON}
              error={fieldErrors.name}
              autoComplete="name"
              disabled={isLoading}
            />

            <AuthInput
              id="register-username"
              name="username"
              type="text"
              label="Username"
              value={username}
              onChange={handleUsernameChange}
              placeholder="alexmorgan"
              icon={USERNAME_ICON}
              error={fieldErrors.username}
              autoComplete="username"
              disabled={isLoading}
            />

            <div className="auth-actions-row">
              <button
                type="button"
                className="auth-secondary-btn"
                onClick={handleBackStep}
                disabled={isLoading}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Back</span>
              </button>

              <button type="submit" className="auth-submit-btn" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 size={18} className="auth-spinner" aria-hidden="true" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <span>Create account</span>
                )}
              </button>
            </div>
          </>
        )}
      </form>
    </AuthLayout>
  );
}
