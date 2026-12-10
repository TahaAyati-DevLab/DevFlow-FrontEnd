import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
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
import { usePreferences } from '../../context/preferencesContext';
import { parseBackendError, registerUser } from '../../services/authService';
import { formatNumber } from '../../utils/formatLocale';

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
  const { language, t, isRtl } = usePreferences();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.title = `DevFlow — ${t.auth.registerTitle}`;
  }, [t.auth.registerTitle]);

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
        {t.auth.alreadyHaveAccount} <Link to="/login">{t.auth.signInLink}</Link>
      </>
    ),
    [t.auth.alreadyHaveAccount, t.auth.signInLink]
  );

  const stepLabel = t.auth.stepOf.replace('{step}', formatNumber(step, language));
  const NextIcon = isRtl ? ArrowLeft : ArrowRight;
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <AuthLayout
      title={t.auth.registerTitle}
      subtitle={t.auth.registerSubtitle}
      footer={footer}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-steps" aria-label={stepLabel}>
          <div className="auth-steps-meta">
            <span>{stepLabel}</span>
            <span>{step === 1 ? t.auth.stepCredentials : t.auth.stepProfile}</span>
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
              id="register-password"
              name="password"
              label={t.auth.passwordLabel}
              value={password}
              onChange={handlePasswordChange}
              placeholder={t.auth.registerPasswordPlaceholder}
              error={fieldErrors.password}
              autoComplete="new-password"
              disabled={isLoading}
            />

            <button
              type="submit"
              className="auth-submit-btn cr-btn-primary"
              disabled={isLoading || !isStepOneFilled}
            >
              <span>{t.auth.continueBtn}</span>
              <NextIcon size={17} aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <AuthInput
              id="register-name"
              name="name"
              type="text"
              label={t.auth.fullNameLabel}
              value={name}
              onChange={handleNameChange}
              placeholder={t.auth.fullNamePlaceholder}
              icon={USER_ICON}
              error={fieldErrors.name}
              autoComplete="name"
              disabled={isLoading}
            />

            <AuthInput
              id="register-username"
              name="username"
              type="text"
              label={t.auth.usernameLabel}
              value={username}
              onChange={handleUsernameChange}
              placeholder={t.auth.usernamePlaceholder}
              icon={USERNAME_ICON}
              error={fieldErrors.username}
              autoComplete="username"
              disabled={isLoading}
            />

            <div className="auth-actions-row">
              <button
                type="button"
                className="auth-secondary-btn cr-control"
                onClick={handleBackStep}
                disabled={isLoading}
              >
                <BackIcon size={16} aria-hidden="true" />
                <span>{t.auth.backBtn}</span>
              </button>

              <button
                type="submit"
                className="auth-submit-btn cr-btn-primary"
                disabled={isLoading || !isStepTwoFilled}
              >
                {isLoading ? (
                  <>
                    <Loader2 size={18} className="auth-spinner" aria-hidden="true" />
                    <span>{t.auth.creatingAccount}</span>
                  </>
                ) : (
                  <span>{t.auth.createAccountBtn}</span>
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
