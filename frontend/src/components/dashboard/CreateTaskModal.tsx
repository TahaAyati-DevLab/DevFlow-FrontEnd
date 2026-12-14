import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Check,
  ListPlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { useModalDialog } from '../../hooks/useModalDialog';
import {
  resolveTaskErrorMessage,
  type CreateTaskPayload,
  type TaskErrorMessages,
} from '../../services/taskService';
import { formatNumber, formatRatio } from '../../utils/formatLocale';
import type { NormalizedChecklistDisplay } from '../../utils/taskDisplay';

export interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateTaskPayload) => Promise<void>;
}

export interface EditTaskFormPayload {
  title: string;
  description: string;
}

export interface TaskFormModalProps {
  mode: 'create' | 'edit';
  initialTitle?: string;
  initialDescription?: string;
  readOnlyChecklist?: readonly NormalizedChecklistDisplay[];
  icon: ReactNode;
  dialogTitle: string;
  closeLabel: string;
  titleLabel: string;
  titlePlaceholder: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  checklistLabel: string;
  checklistPreservedNote?: string;
  cancelLabel: string;
  submitLabel: string;
  submittingLabel: string;
  errorMessages: TaskErrorMessages;
  fallbackFocusSelector?: string;
  onClose: () => void;
  onCreateSubmit?: (payload: CreateTaskPayload) => Promise<void>;
  onEditSubmit?: (payload: EditTaskFormPayload) => Promise<void>;
}

interface DraftChecklistItem {
  id: string;
  title: string;
  isCompleted: boolean;
}

const TASK_MODAL_ICON = <ListPlus size={16} />;

/**
 * Reusable Minimal Crystal dialog for creating a task or editing a task's title and description.
 */
export function TaskFormModal({
  mode,
  initialTitle = '',
  initialDescription = '',
  readOnlyChecklist = [],
  icon,
  dialogTitle,
  closeLabel,
  titleLabel,
  titlePlaceholder,
  descriptionLabel,
  descriptionPlaceholder,
  checklistLabel,
  checklistPreservedNote,
  cancelLabel,
  submitLabel,
  submittingLabel,
  errorMessages,
  fallbackFocusSelector,
  onClose,
  onCreateSubmit,
  onEditSubmit,
}: TaskFormModalProps) {
  const { language, t } = usePreferences();

  const dialogTitleId = useId();
  const titleInputId = useId();
  const descriptionInputId = useId();
  const checklistInputId = useId();
  const errorId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const checklistInputRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);
  const isSubmittingRef = useRef(false);
  const errorFocusTimerRef = useRef<number | null>(null);
  const checklistCounterRef = useRef(0);

  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [checklistItems, setChecklistItems] = useState<DraftChecklistItem[]>([]);
  const [newChecklistTitle, setNewChecklistTitle] = useState('');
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
    initialFocusRef: titleInputRef,
    isBusyRef: isSubmittingRef,
    onClose,
    fallbackFocusSelector,
  });

  const handleTitleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value);
    setErrorMessage(null);
  }, []);

  const handleDescriptionChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      setDescription(event.target.value);
      setErrorMessage(null);
    },
    []
  );

  const handleNewChecklistChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setNewChecklistTitle(event.target.value);
      setErrorMessage(null);
    },
    []
  );

  const handleAddChecklistItem = useCallback(() => {
    if (mode !== 'create' || isSubmittingRef.current) return;
    const trimmedItem = newChecklistTitle.trim();
    if (!trimmedItem) return;

    checklistCounterRef.current += 1;
    const itemId = `chk_${checklistCounterRef.current}`;

    setChecklistItems((prev) => [
      ...prev,
      {
        id: itemId,
        title: trimmedItem,
        isCompleted: false,
      },
    ]);
    setNewChecklistTitle('');
    setErrorMessage(null);
    checklistInputRef.current?.focus();
  }, [mode, newChecklistTitle]);

  const handleChecklistInputKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        handleAddChecklistItem();
      }
    },
    [handleAddChecklistItem]
  );

  const handleToggleChecklistItem = useCallback((itemId: string) => {
    if (mode !== 'create' || isSubmittingRef.current) return;
    setChecklistItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, isCompleted: !item.isCompleted } : item
      )
    );
  }, [mode]);

  const handleChecklistItemTitleChange = useCallback(
    (itemId: string, nextTitle: string) => {
      if (mode !== 'create' || isSubmittingRef.current) return;
      setChecklistItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, title: nextTitle } : item
        )
      );
      setErrorMessage(null);
    },
    [mode]
  );

  const handleRemoveChecklistItem = useCallback((itemId: string) => {
    if (mode !== 'create' || isSubmittingRef.current) return;
    setChecklistItems((prev) => prev.filter((item) => item.id !== itemId));
  }, [mode]);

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
      if (mode === 'edit') {
        if (!onEditSubmit) {
          throw new Error(errorMessages.fallbackError);
        }
        await onEditSubmit({
          title: title.trim(),
          description: description.trim(),
        });
      } else {
        if (!onCreateSubmit) {
          throw new Error(errorMessages.fallbackError);
        }
        await onCreateSubmit({
          title: title.trim(),
          description: description.trim(),
          checklist: checklistItems
            .map((item) => ({
              title: item.title.trim(),
              isCompleted: item.isCompleted,
            }))
            .filter((item) => item.title.length > 0),
        });
      }

      if (isMountedRef.current) {
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        onClose();
      }
    } catch (error: unknown) {
      if (
        axios.isCancel(error) ||
        (error instanceof Error &&
          (error.name === 'AbortError' || error.name === 'CanceledError'))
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

      const resolvedError = resolveTaskErrorMessage(error, errorMessages);
      setErrorMessage(resolvedError);

      if (errorFocusTimerRef.current !== null) {
        cancelAnimationFrame(errorFocusTimerRef.current);
      }
      errorFocusTimerRef.current = requestAnimationFrame(() => {
        if (isMountedRef.current) {
          titleInputRef.current?.focus();
        }
      });
    }
  };

  const isSubmitDisabled = isSubmitting || title.trim().length === 0;
  const isAddDisabled = isSubmitting || newChecklistTitle.trim().length === 0;
  const completedReadOnlyCount = readOnlyChecklist.filter(
    (item) => item.isCompleted
  ).length;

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
        className="df-modal cr-surface-elevated df-modal--task"
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
      >
        <div className="df-modal-header">
          <div className="df-modal-title-wrap">
            <span className="df-modal-icon-badge cr-facet-badge" aria-hidden="true">
              {icon}
            </span>
            <h2 id={dialogTitleId} className="df-modal-title">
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
            <label htmlFor={titleInputId} className="df-modal-label">
              {titleLabel}
            </label>
            <input
              ref={titleInputRef}
              id={titleInputId}
              name="title"
              type="text"
              className={`df-modal-input cr-input${errorMessage ? ' df-modal-input--error' : ''}`}
              value={title}
              onChange={handleTitleChange}
              placeholder={titlePlaceholder}
              disabled={isSubmitting}
              aria-invalid={Boolean(errorMessage)}
              aria-describedby={errorMessage ? errorId : undefined}
              autoComplete="off"
            />
          </div>

          <div className="df-modal-field">
            <label htmlFor={descriptionInputId} className="df-modal-label">
              {descriptionLabel}
            </label>
            <textarea
              id={descriptionInputId}
              name="description"
              rows={3}
              className="df-modal-input cr-input df-modal-textarea"
              value={description}
              onChange={handleDescriptionChange}
              placeholder={descriptionPlaceholder}
              disabled={isSubmitting}
            />
          </div>

          {mode === 'create' ? (
            <div className="df-modal-field">
              <div className="df-task-checklist-header">
                <label htmlFor={checklistInputId} className="df-modal-label">
                  {checklistLabel}
                </label>
                <span className="df-section-count-pill">
                  {formatNumber(checklistItems.length, language)}
                </span>
              </div>

              <div className="df-task-checklist-add-row">
                <input
                  ref={checklistInputRef}
                  id={checklistInputId}
                  name="checklistItem"
                  type="text"
                  className="df-modal-input cr-input df-task-checklist-input"
                  value={newChecklistTitle}
                  onChange={handleNewChecklistChange}
                  onKeyDown={handleChecklistInputKeyDown}
                  placeholder={t.taskModal.checklistPlaceholder}
                  disabled={isSubmitting}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="df-task-checklist-add-btn"
                  onClick={handleAddChecklistItem}
                  disabled={isAddDisabled}
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>{t.taskModal.addChecklistItem}</span>
                </button>
              </div>

              {checklistItems.length > 0 ? (
                <ul
                  className="df-task-modal-checklist"
                  aria-label={checklistLabel}
                >
                  {checklistItems.map((item) => (
                    <li key={item.id} className="df-task-modal-checklist-row cr-surface-recessed">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.isCompleted}
                        className={`df-task-checkbox${
                          item.isCompleted ? ' df-task-checkbox--checked' : ''
                        }`}
                        onClick={() => handleToggleChecklistItem(item.id)}
                        disabled={isSubmitting}
                        aria-label={`${t.taskModal.toggleChecklistItem}: ${item.title}`}
                      >
                        {item.isCompleted && (
                          <Check size={12} strokeWidth={3} aria-hidden="true" />
                        )}
                      </button>

                      <input
                        type="text"
                        className={`df-task-modal-checklist-item-input${
                          item.isCompleted ? ' df-task-modal-checklist-item-input--done' : ''
                        }`}
                        value={item.title}
                        onChange={(event) =>
                          handleChecklistItemTitleChange(item.id, event.target.value)
                        }
                        disabled={isSubmitting}
                        aria-label={item.title || checklistLabel}
                      />

                      <button
                        type="button"
                        className="df-task-modal-checklist-remove"
                        onClick={() => handleRemoveChecklistItem(item.id)}
                        disabled={isSubmitting}
                        aria-label={`${t.taskModal.removeChecklistItem}: ${item.title}`}
                        title={t.taskModal.removeChecklistItem}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="df-task-checklist-empty">{t.taskModal.checklistEmpty}</p>
              )}
            </div>
          ) : (
            readOnlyChecklist.length > 0 && (
              <div className="df-modal-field">
                <div className="df-task-checklist-header">
                  <span className="df-modal-label">{checklistLabel}</span>
                  <span className="df-section-count-pill">
                    {formatRatio(
                      completedReadOnlyCount,
                      readOnlyChecklist.length,
                      language
                    )}
                  </span>
                </div>

                <div className="df-task-checklist df-task-checklist--readonly">
                  <ul className="df-task-checklist-preview" aria-label={checklistLabel}>
                    {readOnlyChecklist.map((item, itemIndex) => (
                      <li
                        key={item.id ?? `readonly-chk-${itemIndex}`}
                        className={`df-task-checklist-preview-item${
                          item.isCompleted ? ' df-task-checklist-preview-item--done' : ''
                        }`}
                      >
                        <span
                          className={`df-task-checklist-bullet${
                            item.isCompleted ? ' df-task-checklist-bullet--done' : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          <bdi>{item.title}</bdi>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {checklistPreservedNote && (
                  <p className="df-task-checklist-note">{checklistPreservedNote}</p>
                )}
              </div>
            )
          )}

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

/**
 * Minimal Crystal modal dialog for creating a task with title, description, and checklist items.
 */
export function CreateTaskModal({
  isOpen,
  onClose,
  onSubmit,
}: CreateTaskModalProps) {
  const { t } = usePreferences();

  const errorMessages = useMemo(
    () => ({
      serverError: t.states.errorServer,
      networkError: t.taskModal.networkError,
      fallbackError: t.taskModal.errorFallback,
    }),
    [t.states.errorServer, t.taskModal.errorFallback, t.taskModal.networkError]
  );

  if (!isOpen) {
    return null;
  }

  return (
    <TaskFormModal
      mode="create"
      icon={TASK_MODAL_ICON}
      dialogTitle={t.taskModal.title}
      closeLabel={t.taskModal.closeLabel}
      titleLabel={t.taskModal.titleLabel}
      titlePlaceholder={t.taskModal.titlePlaceholder}
      descriptionLabel={t.taskModal.descriptionLabel}
      descriptionPlaceholder={t.taskModal.descriptionPlaceholder}
      checklistLabel={t.taskModal.checklistLabel}
      cancelLabel={t.taskModal.cancel}
      submitLabel={t.taskModal.submit}
      submittingLabel={t.taskModal.submitting}
      errorMessages={errorMessages}
      fallbackFocusSelector=".df-create-trigger"
      onClose={onClose}
      onCreateSubmit={onSubmit}
    />
  );
}
