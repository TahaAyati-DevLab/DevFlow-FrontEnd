import { useCallback, useEffect, useId, useRef, useState } from 'react';
import axios from 'axios';
import { AlertCircle, AlertTriangle, Loader2, X } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { useModalDialog } from '../../hooks/useModalDialog';
import {
  getCategoryIdentifier,
  resolveCategoryErrorMessage,
} from '../../services/categoryService';
import type { CategoryItem } from '../../types/dashboard';

export interface DeleteCategoryModalProps {
  category: CategoryItem | null;
  onClose: () => void;
  onConfirm: (category: CategoryItem) => Promise<void>;
}

interface DeleteCategoryDialogProps {
  category: CategoryItem;
  onClose: () => void;
  onConfirm: (category: CategoryItem) => Promise<void>;
}

function resolveDisplayTitle(category: CategoryItem, fallback: string): string {
  const candidate = category as CategoryItem & { name?: unknown };
  if (typeof category.title === 'string' && category.title.trim()) {
    return category.title.trim();
  }
  if (typeof candidate.name === 'string' && candidate.name.trim()) {
    return candidate.name.trim();
  }
  return fallback;
}

function DeleteCategoryDialog({
  category,
  onClose,
  onConfirm,
}: DeleteCategoryDialogProps) {
  const { t } = usePreferences();
  const titleId = useId();
  const descriptionId = useId();
  const errorId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  const isMountedRef = useRef(true);
  const isDeletingRef = useRef(false);

  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useModalDialog({
    dialogRef,
    initialFocusRef: cancelButtonRef,
    isBusyRef: isDeletingRef,
    onClose,
    fallbackFocusSelector: '.df-category-delete-btn',
  });

  const handleCancel = useCallback(() => {
    if (isDeletingRef.current) return;
    onClose();
  }, [onClose]);

  const handleConfirm = async () => {
    if (isDeletingRef.current || isDeleting) return;

    setErrorMessage(null);
    isDeletingRef.current = true;
    setIsDeleting(true);

    try {
      await onConfirm(category);
      if (isMountedRef.current) {
        isDeletingRef.current = false;
        setIsDeleting(false);
        onClose();
      }
    } catch (error: unknown) {
      if (
        axios.isCancel(error) ||
        (error instanceof Error && error.name === 'AbortError')
      ) {
        if (isMountedRef.current) {
          isDeletingRef.current = false;
          setIsDeleting(false);
        }
        return;
      }

      if (!isMountedRef.current) return;
      isDeletingRef.current = false;
      setIsDeleting(false);

      const resolvedError = resolveCategoryErrorMessage(error, {
        serverError: t.states.errorServer,
        networkError: t.deleteCategoryModal.networkError,
        fallbackError: t.deleteCategoryModal.errorFallback,
      });
      setErrorMessage(resolvedError);
    }
  };

  const categoryTitle = resolveDisplayTitle(category, t.categories.untitled);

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
        aria-describedby={errorMessage ? `${descriptionId} ${errorId}` : descriptionId}
      >
        <div className="df-modal-header">
          <div className="df-modal-title-wrap">
            <span
              className="df-modal-icon-badge df-modal-icon-badge--danger"
              aria-hidden="true"
            >
              <AlertTriangle size={16} />
            </span>
            <h2 id={titleId} className="df-modal-title">
              {t.deleteCategoryModal.title}
            </h2>
          </div>

          <button
            type="button"
            className="df-modal-close"
            onClick={handleCancel}
            disabled={isDeleting}
            aria-label={t.deleteCategoryModal.closeLabel}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="df-modal-form">
          <p id={descriptionId} className="df-modal-description">
            {t.deleteCategoryModal.confirmPrefix}
            <strong>
              <bdi>{categoryTitle}</bdi>
            </strong>
            {t.deleteCategoryModal.confirmSuffix}
          </p>

          {errorMessage && (
            <div id={errorId} className="df-modal-error" role="alert">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="df-modal-actions">
            <button
              ref={cancelButtonRef}
              type="button"
              className="df-modal-cancel"
              onClick={handleCancel}
              disabled={isDeleting}
            >
              {t.deleteCategoryModal.cancel}
            </button>
            <button
              type="button"
              className="df-modal-submit df-modal-submit--danger"
              onClick={handleConfirm}
              disabled={isDeleting}
              aria-busy={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 size={15} className="df-state-spinner" aria-hidden="true" />
                  <span>{t.deleteCategoryModal.deleting}</span>
                </>
              ) : (
                <span>{t.deleteCategoryModal.confirm}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Liquid Glass confirmation dialog for permanently removing a category via the backend API.
 */
export function DeleteCategoryModal({
  category,
  onClose,
  onConfirm,
}: DeleteCategoryModalProps) {
  if (!category) {
    return null;
  }

  return (
    <DeleteCategoryDialog
      key={getCategoryIdentifier(category) ?? category.title}
      category={category}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}
