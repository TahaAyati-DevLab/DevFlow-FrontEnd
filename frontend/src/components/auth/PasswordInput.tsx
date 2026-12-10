import { memo, useState, type ChangeEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Lock } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';

interface PasswordInputProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  error?: string;
  autoComplete?: string;
  disabled?: boolean;
}

/**
 * Reusable password input with visibility toggle.
 * Displays server-returned field errors when provided.
 */
export const PasswordInput = memo(function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  placeholder = '••••••••',
  error,
  autoComplete,
  disabled = false,
}: PasswordInputProps) {
  const { t } = usePreferences();
  const [isVisible, setIsVisible] = useState(false);
  const errorId = `${id}-error`;

  return (
    <div className="auth-field">
      <label htmlFor={id} className="auth-label">
        <span>{label}</span>
      </label>

      <div className="auth-input-wrapper">
        <span className="auth-input-icon" aria-hidden="true">
          <Lock size={17} />
        </span>
        <input
          id={id}
          name={name}
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`auth-input cr-input auth-input--with-toggle${error ? ' auth-input--error' : ''}`}
        />
        <button
          type="button"
          className="auth-password-toggle"
          onClick={() => setIsVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={isVisible ? t.auth.hidePassword : t.auth.showPassword}
          aria-pressed={isVisible}
        >
          {isVisible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>

      {error && (
        <span id={errorId} className="auth-field-error" role="alert">
          <AlertCircle size={13} aria-hidden="true" />
          <span>{error}</span>
        </span>
      )}
    </div>
  );
});
