import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import axios from 'axios';
import { AlertCircle, Layers, Loader2, X } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { resolveCategoryErrorMessage } from '../../services/categoryService';

export interface CreateCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (title: string) => Promise<void>;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface CreateCategoryDialogProps {
  onClose: () => void;
  onSubmit: (title: string) => Promise<void>;
}

function CreateCategoryDialog({ onClose, onSubmit }: CreateCategoryDialogProps) {
  const { t } = usePreferences();
  const titleId = useId();
  const inputId = useId();
  const errorId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const isMountedRef = useRef(true);
  const isSubmittingRef = useRef(false);
  const errorFocusTimerRef = useRef<number | null>(null);

  const [title, setTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (errorFocusTimerRef.current !== null) {
        cancelAnimationFrame(errorFocusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    previousActiveRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isSubmittingRef.current) return;
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;

      const previous = previousActiveRef.current;
      if (previous && previous.isConnected && previous !== document.body) {
        previous.focus();
      } else {
        document.querySelector<HTMLElement>('.df-create-trigger')?.focus();
      }
    };
  }, []);

  const handleTitleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleCancel = useCallback(() => {
    if (isSubmittingRef.current) return;
    onCloseRef.current();
  }, []);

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
        onCloseRef.current();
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

      const resolvedError = resolveCategoryErrorMessage(error, {
        serverError: t.states.errorServer,
        networkError: t.categoryModal.networkError,
        fallbackError: t.categoryModal.errorFallback,
      });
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
        className="df-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="df-modal-header">
          <div className="df-modal-title-wrap">
            <span className="df-modal-icon-badge" aria-hidden="true">
              <Layers size={16} />
            </span>
            <h2 id={titleId} className="df-modal-title">
              {t.categoryModal.title}
            </h2>
          </div>

          <button
            type="button"
            className="df-modal-close"
            onClick={handleCancel}
            disabled={isSubmitting}
            aria-label={t.categoryModal.closeLabel}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <form className="df-modal-form" onSubmit={handleSubmit} noValidate>
          <div className="df-modal-field">
            <label htmlFor={inputId} className="df-modal-label">
              {t.categoryModal.fieldLabel}
            </label>
            <input
              ref={inputRef}
              id={inputId}
              name="title"
              type="text"
              className={`df-modal-input${errorMessage ? ' df-modal-input--error' : ''}`}
              value={title}
              onChange={handleTitleChange}
              placeholder={t.categoryModal.placeholder}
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
              className="df-modal-cancel"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              {t.categoryModal.cancel}
            </button>
            <button
              type="submit"
              className="df-modal-submit"
              disabled={isSubmitDisabled}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="df-state-spinner" aria-hidden="true" />
                  <span>{t.categoryModal.submitting}</span>
                </>
              ) : (
                <span>{t.categoryModal.submit}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Liquid Glass modal dialog for creating a workspace category with a single Title field.
 */
export function CreateCategoryModal({
  isOpen,
  onClose,
  onSubmit,
}: CreateCategoryModalProps) {
  if (!isOpen) {
    return null;
  }

  return <CreateCategoryDialog onClose={onClose} onSubmit={onSubmit} />;
}
