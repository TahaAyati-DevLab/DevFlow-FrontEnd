import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Loader2, Mail } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { usePreferences } from '../../context/preferencesContext';
import { parseBackendError, verifyEmail } from '../../services/authService';

const CODE_LENGTH = 6;
const EMPTY_DIGITS = Array<string>(CODE_LENGTH).fill('');
const MAIL_ICON = <Mail size={17} />;

interface VerifyLocationState {
  email?: string;
  message?: string;
}

interface VerifyFieldErrors {
  email?: string;
  code?: string;
}

export function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t, isRtl } = usePreferences();
  const locationState = location.state as VerifyLocationState | null;

  const routeEmail = useMemo(() => {
    const stateEmail = locationState?.email?.trim();
    if (stateEmail) return stateEmail;
    const paramEmail = new URLSearchParams(location.search).get('email')?.trim();
    return paramEmail || '';
  }, [location.search, locationState?.email]);

  const [manualEmail, setManualEmail] = useState(routeEmail);
  const [digits, setDigits] = useState<string[]>(EMPTY_DIGITS);
  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<VerifyFieldErrors>({});
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const isSubmittingRef = useRef(false);

  const activeEmail = routeEmail || manualEmail;
  const isFormFilled =
    activeEmail.trim().length > 0 && digits.every((digit) => digit.length > 0);

  useEffect(() => {
    if (routeEmail) {
      inputRefs.current[0]?.focus();
    }
  }, [routeEmail]);

  const handleManualEmailChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setManualEmail(e.target.value);
    setFieldErrors((prev) => (prev.email ? { ...prev, email: undefined } : prev));
  }, []);

  const submitCode = useCallback(
    async (codeToSubmit: string) => {
      if (isSubmittingRef.current || isLoading) return;

      isSubmittingRef.current = true;
      setIsLoading(true);
      setFieldErrors({});

      try {
        await verifyEmail({
          email: activeEmail,
          code: codeToSubmit,
        });

        navigate('/dashboard', { replace: true });
      } catch (error) {
        const parsed = parseBackendError(error);
        if (parsed.statusCode === 409) {
          setFieldErrors({ email: parsed.message });
        } else {
          setFieldErrors({ code: parsed.message });
        }
      } finally {
        isSubmittingRef.current = false;
        setIsLoading(false);
      }
    },
    [activeEmail, isLoading, navigate]
  );

  const handleDigitChange = useCallback(
    (index: number, rawValue: string) => {
      if (isLoading) return;

      const numericOnly = rawValue.replace(/\D/g, '');
      if (!numericOnly) {
        setDigits((prev) => {
          if (!prev[index]) return prev;
          const next = [...prev];
          next[index] = '';
          return next;
        });
        setFieldErrors((prev) => (prev.code ? { ...prev, code: undefined } : prev));
        return;
      }

      if (numericOnly.length > 1) {
        const next = [...digits];
        let cursor = index;
        for (const char of numericOnly) {
          if (cursor >= CODE_LENGTH) break;
          next[cursor] = char;
          cursor += 1;
        }
        setDigits(next);
        setFieldErrors((prev) => (prev.code ? { ...prev, code: undefined } : prev));

        const nextFocus = Math.min(cursor, CODE_LENGTH - 1);
        inputRefs.current[nextFocus]?.focus();

        const fullCode = next.join('');
        if (
          activeEmail.trim().length > 0 &&
          fullCode.length === CODE_LENGTH &&
          next.every(Boolean)
        ) {
          void submitCode(fullCode);
        }
        return;
      }

      const next = [...digits];
      next[index] = numericOnly;
      setDigits(next);
      setFieldErrors((prev) => (prev.code ? { ...prev, code: undefined } : prev));

      if (index < CODE_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }

      const fullCode = next.join('');
      if (
        activeEmail.trim().length > 0 &&
        fullCode.length === CODE_LENGTH &&
        next.every(Boolean)
      ) {
        void submitCode(fullCode);
      }
    },
    [activeEmail, digits, isLoading, submitCode]
  );

  const handleKeyDown = useCallback(
    (index: number, e: KeyboardEvent<HTMLInputElement>) => {
      if (isLoading) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        setFieldErrors((prev) => (prev.code ? { ...prev, code: undefined } : prev));

        if (digits[index]) {
          const next = [...digits];
          next[index] = '';
          setDigits(next);
          return;
        }

        if (index > 0) {
          const next = [...digits];
          next[index - 1] = '';
          setDigits(next);
          inputRefs.current[index - 1]?.focus();
        }
        return;
      }

      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault();
        inputRefs.current[index - 1]?.focus();
        return;
      }

      if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
        e.preventDefault();
        inputRefs.current[index + 1]?.focus();
      }
    },
    [digits, isLoading]
  );

  const handlePaste = useCallback(
    (index: number, e: ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      if (isLoading) return;

      const pastedDigits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH);
      if (!pastedDigits) return;

      const startIndex = pastedDigits.length === CODE_LENGTH ? 0 : index;
      const next = [...digits];
      let cursor = startIndex;

      for (const char of pastedDigits) {
        if (cursor >= CODE_LENGTH) break;
        next[cursor] = char;
        cursor += 1;
      }

      setDigits(next);
      setFieldErrors((prev) => (prev.code ? { ...prev, code: undefined } : prev));

      const nextFocus = Math.min(cursor, CODE_LENGTH - 1);
      inputRefs.current[nextFocus]?.focus();

      const fullCode = next.join('');
      if (
        activeEmail.trim().length > 0 &&
        fullCode.length === CODE_LENGTH &&
        next.every(Boolean)
      ) {
        void submitCode(fullCode);
      }
    },
    [activeEmail, digits, isLoading, submitCode]
  );

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isFormFilled) return;
    void submitCode(digits.join(''));
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const footer = useMemo(
    () => (
      <Link to="/register" className="auth-back-link">
        <BackIcon size={15} aria-hidden="true" />
        <span>{t.auth.backToRegistration}</span>
      </Link>
    ),
    [BackIcon, t.auth.backToRegistration]
  );

  return (
    <AuthLayout
      title={t.auth.verifyTitle}
      subtitle={locationState?.message?.trim() || undefined}
      footer={footer}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {routeEmail ? (
          <div className="auth-field">
            <div className="auth-email-badge cr-surface-recessed" aria-label={`Verification email: ${routeEmail}`}>
              <Mail size={15} aria-hidden="true" />
              <span>{routeEmail}</span>
            </div>
            {fieldErrors.email && (
              <span id="verify-email-error" className="auth-field-error" role="alert">
                <AlertCircle size={13} aria-hidden="true" />
                <span>{fieldErrors.email}</span>
              </span>
            )}
          </div>
        ) : (
          <AuthInput
            id="verify-email"
            name="email"
            type="email"
            label={t.auth.emailLabel}
            value={manualEmail}
            onChange={handleManualEmailChange}
            placeholder={t.auth.emailPlaceholder}
            icon={MAIL_ICON}
            error={fieldErrors.email}
            autoComplete="email"
            disabled={isLoading}
          />
        )}

        <div className="auth-otp-field">
          <span id="otp-label" className="auth-label">
            {t.auth.verificationCodeLabel}
          </span>
          <div
            className="auth-otp-group"
            role="group"
            aria-labelledby="otp-label"
            aria-describedby={fieldErrors.code ? 'verify-code-error' : undefined}
          >
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
                value={digit}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={(e) => handlePaste(index, e)}
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.code)}
                className={`auth-otp-input cr-input${fieldErrors.code ? ' auth-otp-input--error' : ''}`}
              />
            ))}
          </div>
          {fieldErrors.code && (
            <span id="verify-code-error" className="auth-field-error" role="alert">
              <AlertCircle size={13} aria-hidden="true" />
              <span>{fieldErrors.code}</span>
            </span>
          )}
        </div>

        <button
          type="submit"
          className="auth-submit-btn cr-btn-primary"
          disabled={isLoading || !isFormFilled}
        >
          {isLoading ? (
            <>
              <Loader2 size={18} className="auth-spinner" aria-hidden="true" />
              <span>{t.auth.verifying}</span>
            </>
          ) : (
            <span>{t.auth.verifyEmailBtn}</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
