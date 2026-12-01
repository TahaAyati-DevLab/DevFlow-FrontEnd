import { useCallback, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Loader2,
  Mail,
  User,
} from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { PasswordInput } from '../../components/auth/PasswordInput';
import { parseBackendError, registerUser } from '../../services/authService';

interface RegisterFieldErrors {
  name?: string;
  username?: string;
  email?: string;
  password?: string;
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
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleNameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
    setFieldErrors((prev) => (prev.name ? { ...prev, name: undefined } : prev));
    setRequestError(null);
  }, []);

  const handleUsernameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setUsername(e.target.value);
    setFieldErrors((prev) => (prev.username ? { ...prev, username: undefined } : prev));
    setRequestError(null);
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

  const handleBackStep = useCallback(() => {
    setRequestError(null);
    setStep(1);
  }, []);

  const isStepOneFilled = email.trim().length > 0 && password.length > 0;
  const isStepTwoFilled =
    isStepOneFilled && name.trim().length > 0 && username.trim().length > 0;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;
    setRequestError(null);

    if (step === 1) {
      if (!isStepOneFilled) return;
      setStep(2);
      return;
    }

    if (!isStepTwoFilled) return;

    setFieldErrors({});
    setIsLoading(true);

    try {
      const data = await registerUser({
        name,
        username,
        email,
        password,
      });

      navigate('/verify-email', {
        state: {
          email: data.email,
          message: data.message,
        },
      });
    } catch (error) {
      const parsed = parseBackendError(error);
      const nextFieldErrors: RegisterFieldErrors = {
        name: parsed.fieldErrors.name,
        username: parsed.fieldErrors.username,
        email: parsed.fieldErrors.email,
        password: parsed.fieldErrors.password,
      };

      const hasFieldErrors = Object.values(nextFieldErrors).some(Boolean);
      if (hasFieldErrors) {
        setFieldErrors(nextFieldErrors);
        if (nextFieldErrors.email || nextFieldErrors.password) {
          setStep(1);
        }
        return;
      }

      if (parsed.statusCode === 409 && parsed.message) {
        setFieldErrors({
          email: parsed.message,
          username: parsed.message,
        });
        return;
      }

      if (parsed.message) {
        setRequestError(parsed.message);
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

            <button
              type="submit"
              className="auth-submit-btn"
              disabled={isLoading || !isStepOneFilled}
            >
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

              <button
                type="submit"
                className="auth-submit-btn"
                disabled={isLoading || !isStepTwoFilled}
              >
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

            {requestError && (
              <span className="auth-field-error" role="alert">
                <AlertCircle size={13} aria-hidden="true" />
                <span>{requestError}</span>
              </span>
            )}
          </>
        )}
      </form>
    </AuthLayout>
  );
}
