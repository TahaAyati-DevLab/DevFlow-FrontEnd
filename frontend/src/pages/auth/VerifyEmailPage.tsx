import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AlertCircle, ArrowLeft, Loader2, Mail } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { verifyEmail } from '../../services/authService';

const CODE_LENGTH = 6;
const EMPTY_DIGITS = Array<string>(CODE_LENGTH).fill('');

interface VerifyLocationState {
  email?: string;
  message?: string;
}

function extractServerError(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return 'An unexpected error occurred. Please try again.';
  }

  const data = error.response?.data as
    | { message?: unknown; errors?: unknown }
    | undefined;

  if (typeof data?.errors === 'string' && data.errors.trim()) {
    return data.errors.trim();
  }

  if (Array.isArray(data?.errors)) {
    const messages = data.errors
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object' && 'message' in item) {
          const msg = (item as { message?: unknown }).message;
          return typeof msg === 'string' ? msg.trim() : '';
        }
        return '';
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(', ');
    }
  }

  if (data?.errors && typeof data.errors === 'object') {
    const messages = Object.values(data.errors as Record<string, unknown>)
      .flatMap((val) => (Array.isArray(val) ? val : [val]))
      .filter((val): val is string => typeof val === 'string' && Boolean(val.trim()))
      .map((val) => val.trim());
    if (messages.length > 0) {
      return messages.join(', ');
    }
  }

  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message.trim();
  }

  return error.message || 'Verification failed. Please check your code and try again.';
}

export function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const locationState = location.state as VerifyLocationState | null;

  const email = useMemo(() => {
    const stateEmail = locationState?.email?.trim();
    if (stateEmail) return stateEmail;
    const paramEmail = new URLSearchParams(location.search).get('email')?.trim();
    return paramEmail || '';
  }, [location.search, locationState?.email]);

  const [digits, setDigits] = useState<string[]>(EMPTY_DIGITS);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (email) {
      inputRefs.current[0]?.focus();
    }
  }, [email]);

  const submitCode = useCallback(
    async (codeToSubmit: string) => {
      if (isSubmittingRef.current || isLoading) return;

      if (!email) {
        setErrorMessage('Missing email address. Please register again to receive a verification code.');
        return;
      }

      if (!/^\d{6}$/.test(codeToSubmit)) {
        setErrorMessage('Please enter all 6 digits of your verification code.');
        const firstEmptyIndex = digits.findIndex((d) => !d);
        if (firstEmptyIndex !== -1) {
          inputRefs.current[firstEmptyIndex]?.focus();
        }
        return;
      }

      isSubmittingRef.current = true;
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const data = await verifyEmail({
          email,
          code: codeToSubmit,
        });

        const hasAuthCredentials = Boolean(data?.token || data?.accessToken);
        if (hasAuthCredentials) {
          navigate('/dashboard', { replace: true });
          return;
        }

        navigate('/login', {
          replace: true,
          state: {
            verificationSuccess:
              data?.message || 'Your email has been verified. You can now sign in.',
          },
        });
      } catch (error) {
        setErrorMessage(extractServerError(error));
      } finally {
        isSubmittingRef.current = false;
        setIsLoading(false);
      }
    },
    [digits, email, isLoading, navigate]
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
        setErrorMessage(null);
        return;
      }

      // Handle multi-character input (e.g. mobile autofill or quick typing)
      if (numericOnly.length > 1) {
        const next = [...digits];
        let cursor = index;
        for (const char of numericOnly) {
          if (cursor >= CODE_LENGTH) break;
          next[cursor] = char;
          cursor += 1;
        }
        setDigits(next);
        setErrorMessage(null);

        const nextFocus = Math.min(cursor, CODE_LENGTH - 1);
        inputRefs.current[nextFocus]?.focus();

        const fullCode = next.join('');
        if (fullCode.length === CODE_LENGTH && next.every(Boolean)) {
          void submitCode(fullCode);
        }
        return;
      }

      const next = [...digits];
      next[index] = numericOnly;
      setDigits(next);
      setErrorMessage(null);

      if (index < CODE_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }

      const fullCode = next.join('');
      if (fullCode.length === CODE_LENGTH && next.every(Boolean)) {
        void submitCode(fullCode);
      }
    },
    [digits, isLoading, submitCode]
  );

  const handleKeyDown = useCallback(
    (index: number, e: KeyboardEvent<HTMLInputElement>) => {
      if (isLoading) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        setErrorMessage(null);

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
      setErrorMessage(null);

      const nextFocus = Math.min(cursor, CODE_LENGTH - 1);
      inputRefs.current[nextFocus]?.focus();

      const fullCode = next.join('');
      if (fullCode.length === CODE_LENGTH && next.every(Boolean)) {
        void submitCode(fullCode);
      }
    },
    [digits, isLoading, submitCode]
  );

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void submitCode(digits.join(''));
  };

  const footer = useMemo(
    () => (
      <Link to="/register" className="auth-back-link">
        <ArrowLeft size={15} aria-hidden="true" />
        <span>Back to registration</span>
      </Link>
    ),
    []
  );

  return (
    <AuthLayout
      title="Verify Your Email"
      subtitle="We sent a 6-digit verification code to your email."
      footer={footer}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {email ? (
          <div className="auth-email-badge" aria-label={`Verification email sent to ${email}`}>
            <Mail size={15} aria-hidden="true" />
            <span>{email}</span>
          </div>
        ) : (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>
              No email address was provided. Please{' '}
              <Link to="/register">create an account</Link> first.
            </span>
          </div>
        )}

        {errorMessage && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="auth-otp-field">
          <span id="otp-label" className="auth-label">
            Verification code
          </span>
          <div className="auth-otp-group" role="group" aria-labelledby="otp-label">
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
                disabled={isLoading || !email}
                aria-invalid={Boolean(errorMessage)}
                className={`auth-otp-input${errorMessage ? ' auth-otp-input--error' : ''}`}
              />
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={isLoading || !email}
        >
          {isLoading ? (
            <>
              <Loader2 size={18} className="auth-spinner" aria-hidden="true" />
              <span>Verifying...</span>
            </>
          ) : (
            <span>Verify Email</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
