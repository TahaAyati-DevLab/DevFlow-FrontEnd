import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import axios from 'axios';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useModalDialog } from '../../hooks/useModalDialog';
import {
  resolveCategoryErrorMessage,
  type CategoryErrorMessages,
} from '../../services/categoryService';

export interface CategoryTitleModalProps {
  initialTitle?: string;
  dialogTitle: string;
  closeLabel: string;
  fieldLabel: string;
  placeholder: string;
  cancelLabel: string;
  submitLabel: string;
  submittingLabel: string;
  icon: ReactNode;
  errorMessages: CategoryErrorMessages;
  fallbackFocusSelector?: string;
  onClose: () => void;
  onSubmit: (title: string) => Promise<void>;
}

/**
 * Reusable Minimal Crystal modal dialog with a single Title input field for category creation and editing.
 */
export function CategoryTitleModal({
  initialTitle = '',
  dialogTitle,
  closeLabel,
  fieldLabel,
  placeholder,
  cancelLabel,
  submitLabel,
  submittingLabel,
  icon,
  errorMessages,
  fallbackFocusSelector,
  onClose,
  onSubmit,
}: CategoryTitleModalProps) {
  const titleId = useId();
  const inputId = useId();
  const errorId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);
  const isSubmittingRef = useRef(false);
  const errorFocusTimerRef = useRef<number | null>(null);

  const [title, setTitle] = useState(initialTitle);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (errorFocusTimerRef.current !== null) {
        cancelAnimationFrame(errorFocusTimerRef.current);
      }
    };
  }, []);

  useModalDialog({
    dialogRef,
    initialFocusRef: inputRef,
    isBusyRef: isSubmittingRef,
    onClose,
    fallbackFocusSelector,
  });

  const handleTitleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleCancel = useCallback(() => {
    if (isSubmittingRef.current) return;
    onClose();
  }, [onClose]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmittingRef.current || isSubmitting || !title.trim()) return;

    setErrorMessage(null);
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      await onSubmit(title.trim());
      if (isMountedRef.current) {
        setTitle('');
        setErrorMessage(null);
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        onClose();
      }
    } catch (error: unknown) {
      if (
        axios.isCancel(error) ||
        (error instanceof Error && error.name === 'AbortError')
      ) {
        if (isMountedRef.current) {
          isSubmittingRef.current = false;
          setIsSubmitting(false);
        }
        return;
      }

      if (!isMountedRef.current) return;
      isSubmittingRef.current = false;
      setIsSubmitting(false);

      const resolvedError = resolveCategoryErrorMessage(error, errorMessages);
      setErrorMessage(resolvedError);

      if (errorFocusTimerRef.current !== null) {
        cancelAnimationFrame(errorFocusTimerRef.current);
      }
      errorFocusTimerRef.current = requestAnimationFrame(() => {
        if (isMountedRef.current) {
          inputRef.current?.focus();
        }
      });
    }
  };

  const isSubmitDisabled = isSubmitting || title.trim().length === 0;

  return (
    <div
      className="df-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="df-modal cr-surface-elevated"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="df-modal-header">
          <div className="df-modal-title-wrap">
            <span className="df-modal-icon-badge cr-facet-badge" aria-hidden="true">
              {icon}
            </span>
            <h2 id={titleId} className="df-modal-title">
              {dialogTitle}
            </h2>
          </div>

          <button
            type="button"
            className="df-modal-close"
            onClick={handleCancel}
            disabled={isSubmitting}
            aria-label={closeLabel}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <form className="df-modal-form" onSubmit={handleSubmit} noValidate>
          <div className="df-modal-field">
            <label htmlFor={inputId} className="df-modal-label">
              {fieldLabel}
            </label>
            <input
              ref={inputRef}
              id={inputId}
              name="title"
              type="text"
              className={`df-modal-input cr-input${errorMessage ? ' df-modal-input--error' : ''}`}
              value={title}
              onChange={handleTitleChange}
              placeholder={placeholder}
              disabled={isSubmitting}
              aria-invalid={Boolean(errorMessage)}
              aria-describedby={errorMessage ? errorId : undefined}
              autoComplete="off"
            />
          </div>

          {errorMessage && (
            <div id={errorId} className="df-modal-error" role="alert">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="df-modal-actions">
            <button
              type="button"
              className="df-modal-cancel cr-control"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              className="df-modal-submit cr-btn-primary"
              disabled={isSubmitDisabled}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="df-state-spinner" aria-hidden="true" />
                  <span>{submittingLabel}</span>
                </>
              ) : (
                <span>{submitLabel}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
