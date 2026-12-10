import { memo, type ChangeEvent, type ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

interface AuthInputProps {
  id: string;
  name: string;
  type?: 'text' | 'email';
  label: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  icon: ReactNode;
  error?: string;
  autoComplete?: string;
  disabled?: boolean;
}

/**
 * Reusable accessible text/email input for authentication forms.
 * Displays server-returned field errors when provided.
 */
export const AuthInput = memo(function AuthInput({
  id,
  name,
  type = 'text',
  label,
  value,
  onChange,
  placeholder,
  icon,
  error,
  autoComplete,
  disabled = false,
}: AuthInputProps) {
  const errorId = `${id}-error`;

  return (
    <div className="auth-field">
      <label htmlFor={id} className="auth-label">
        <span>{label}</span>
      </label>

      <div className="auth-input-wrapper">
        <span className="auth-input-icon" aria-hidden="true">
          {icon}
        </span>
        <input
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`auth-input cr-input${error ? ' auth-input--error' : ''}`}
        />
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
