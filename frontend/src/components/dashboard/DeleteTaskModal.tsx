import { useCallback, useEffect, useId, useRef, useState } from 'react';
import axios from 'axios';
import { AlertCircle, AlertTriangle, Loader2, X } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { useModalDialog } from '../../hooks/useModalDialog';
import { resolveTaskErrorMessage } from '../../services/taskService';
import type { TaskItem } from '../../types/dashboard';
import { getTaskDisplayId, getTaskDisplayTitle } from '../../utils/taskDisplay';

export interface DeleteTaskModalProps {
  task: TaskItem | null;
  onClose: () => void;
  onConfirm: (task: TaskItem) => Promise<void>;
}

interface DeleteTaskDialogProps {
  task: TaskItem;
  onClose: () => void;
  onConfirm: (task: TaskItem) => Promise<void>;
}

function DeleteTaskDialog({
  task,
  onClose,
  onConfirm,
}: DeleteTaskDialogProps) {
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
    fallbackFocusSelector: '.df-task-delete-btn',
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
      await onConfirm(task);
      if (isMountedRef.current) {
        isDeletingRef.current = false;
        setIsDeleting(false);
        onClose();
      }
    } catch (error: unknown) {
      if (
        axios.isCancel(error) ||
        (error instanceof Error &&
          (error.name === 'AbortError' || error.name === 'CanceledError'))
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

      const resolvedError = resolveTaskErrorMessage(error, {
        serverError: t.states.errorServer,
        networkError: t.deleteTaskModal.networkError,
        fallbackError: t.deleteTaskModal.errorFallback,
        notFoundError: t.editTaskModal.notFoundError,
      });
      setErrorMessage(resolvedError);
    }
  };

  const taskTitle = getTaskDisplayTitle(task, t.tasksCard.untitled);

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
        className="df-modal cr-surface-elevated df-modal--danger"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={errorMessage ? `${descriptionId} ${errorId}` : descriptionId}
      >
        <div className="df-modal-header">
          <div className="df-modal-title-wrap">
            <span
              className="df-modal-icon-badge cr-facet-badge cr-facet-badge--danger df-modal-icon-badge--danger"
              aria-hidden="true"
            >
              <AlertTriangle size={16} />
            </span>
            <h2 id={titleId} className="df-modal-title">
              {t.deleteTaskModal.title}
            </h2>
          </div>

          <button
            type="button"
            className="df-modal-close"
            onClick={handleCancel}
            disabled={isDeleting}
            aria-label={t.deleteTaskModal.closeLabel}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="df-modal-form">
          <p id={descriptionId} className="df-modal-description">
            {t.deleteTaskModal.confirmPrefix}
            <strong>
              <bdi>{taskTitle}</bdi>
            </strong>
            {t.deleteTaskModal.confirmSuffix}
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
              className="df-modal-cancel cr-control"
              onClick={handleCancel}
              disabled={isDeleting}
            >
              {t.deleteTaskModal.cancel}
            </button>
            <button
              type="button"
              className="df-modal-submit cr-btn-primary df-modal-submit--danger"
              onClick={handleConfirm}
              disabled={isDeleting}
              aria-busy={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 size={15} className="df-state-spinner" aria-hidden="true" />
                  <span>{t.deleteTaskModal.deleting}</span>
                </>
              ) : (
                <span>{t.deleteTaskModal.confirm}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Minimal Crystal confirmation dialog for deleting a main Task.
 */
export function DeleteTaskModal({
  task,
  onClose,
  onConfirm,
}: DeleteTaskModalProps) {
  if (!task) {
    return null;
  }

  return (
    <DeleteTaskDialog
      key={getTaskDisplayId(task) ?? task.title}
      task={task}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}
