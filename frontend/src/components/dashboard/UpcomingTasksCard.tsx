import { memo, useId } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import {
  getChecklistItemUpdateKey,
  getTaskIdentifier,
  isTaskCompleted,
} from '../../services/taskService';
import type { TaskItem } from '../../types/dashboard';
import { formatRatio, toLocalizedDigits } from '../../utils/formatLocale';
import {
  getTaskDisplayId,
  getTaskDisplayTitle,
  normalizeDisplayChecklist,
} from '../../utils/taskDisplay';

export interface UpcomingTasksCardProps {
  tasks: TaskItem[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onToggleTask?: (taskId: string) => void;
  updatingTaskIds?: ReadonlySet<string> | readonly string[];
  onToggleChecklistItem?: (taskId: string, checklistId: string) => void;
  updatingChecklistItemKeys?: ReadonlySet<string> | readonly string[];
  onRequestEdit?: (task: TaskItem) => void;
  onRequestDelete?: (task: TaskItem) => void;
  editingTaskId?: string | null;
  deletingTaskId?: string | null;
  onCreateTask?: () => void;
  emptyMessage?: string;
}

function isTaskIdUpdating(
  updatingTaskIds: ReadonlySet<string> | readonly string[] | undefined,
  taskId: string | undefined
): boolean {
  if (!taskId || !updatingTaskIds) return false;
  if ('has' in updatingTaskIds) {
    return updatingTaskIds.has(taskId);
  }
  return updatingTaskIds.includes(taskId);
}

function isChecklistItemUpdating(
  updatingChecklistItemKeys: ReadonlySet<string> | readonly string[] | undefined,
  taskId: string | undefined,
  checklistId: string | undefined
): boolean {
  if (!taskId || !checklistId || !updatingChecklistItemKeys) return false;
  const key = getChecklistItemUpdateKey(taskId, checklistId);
  if ('has' in updatingChecklistItemKeys) {
    return updatingChecklistItemKeys.has(key);
  }
  return updatingChecklistItemKeys.includes(key);
}

export const UpcomingTasksCard = memo(function UpcomingTasksCard({
  tasks,
  isLoading = false,
  errorMessage = null,
  onRetry,
  onToggleTask,
  updatingTaskIds,
  onToggleChecklistItem,
  updatingChecklistItemKeys,
  onRequestEdit,
  onRequestDelete,
  editingTaskId = null,
  deletingTaskId = null,
  onCreateTask,
  emptyMessage,
}: UpcomingTasksCardProps) {
  const { language, t } = usePreferences();
  const checklistScopeId = useId();
  const resolvedEmptyMessage = emptyMessage ?? t.tasksCard.empty;
  const isActionLocked = Boolean(editingTaskId || deletingTaskId);

  return (
    <section className="df-card cr-surface" aria-labelledby="upcoming-tasks-heading">
      <div className="df-card-header">
        <div>
          <h2 id="upcoming-tasks-heading" className="df-card-title">
            {t.tasksCard.heading}
          </h2>
        </div>

        {onCreateTask && (
          <button
            type="button"
            className="df-text-link-btn df-create-task-btn"
            onClick={onCreateTask}
          >
            <Plus size={14} aria-hidden="true" />
            <span>{t.tasksCard.createAction}</span>
          </button>
        )}
      </div>

      {isLoading ? (
        <div
          className="cr-surface-recessed df-state-card df-state-card--tasks"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <Loader2 size={22} className="df-state-spinner" aria-hidden="true" />
          <h3 className="df-state-title">{t.tasksCard.loadingTitle}</h3>
          <p className="df-state-message">{t.tasksCard.loadingMessage}</p>
        </div>
      ) : errorMessage ? (
        <div
          className="cr-surface-recessed df-state-card df-state-card--error df-state-card--tasks"
          role="alert"
        >
          <span
            className="df-state-icon cr-facet-badge cr-facet-badge--danger df-state-icon--error"
            aria-hidden="true"
          >
            <AlertCircle size={20} />
          </span>
          <h3 className="df-state-title">{t.tasksCard.errorTitle}</h3>
          <p className="df-state-message">{errorMessage}</p>
          {onRetry && (
            <div className="df-state-actions">
              <button
                type="button"
                className="df-state-btn df-state-btn--primary cr-btn-primary"
                onClick={onRetry}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>{t.states.retry}</span>
              </button>
            </div>
          )}
        </div>
      ) : tasks.length > 0 ? (
        <ul className="df-task-list">
          {tasks.map((task, index) => {
            const actualTaskId = getTaskIdentifier(task) ?? getTaskDisplayId(task);
            const taskKey = actualTaskId ?? `task-${index}`;
            const displayTitle = getTaskDisplayTitle(task, t.tasksCard.untitled);
            const isCompleted = isTaskCompleted(task);
            const isUpdating = isTaskIdUpdating(updatingTaskIds, actualTaskId);
            const isToggleDisabled = !onToggleTask || !actualTaskId || isUpdating;
            const description =
              typeof task.description === 'string' ? task.description.trim() : '';
            const checklistItems = normalizeDisplayChecklist(task.checklist);
            const completedChecklistCount = checklistItems.filter(
              (item) => item.isCompleted
            ).length;
            const metaParts = [
              typeof task.project === 'string' ? task.project.trim() : '',
              typeof task.dueLabel === 'string' && task.dueLabel.trim()
                ? toLocalizedDigits(task.dueLabel.trim(), language)
                : '',
            ].filter(Boolean);
            const hasPriority =
              task.priority === 'high' ||
              task.priority === 'medium' ||
              task.priority === 'low';
            const isThisEditing = Boolean(
              actualTaskId && editingTaskId === actualTaskId
            );
            const isThisDeleting = Boolean(
              actualTaskId && deletingTaskId === actualTaskId
            );
            const isActionDisabled = isActionLocked || !actualTaskId;
            const hasTrailingSlot = Boolean(
              hasPriority || onRequestEdit || onRequestDelete
            );
            const checkboxLabel = isCompleted
              ? `${t.tasksCard.markPendingPrefix}${task.title}${t.tasksCard.markPendingSuffix}`
              : `${t.tasksCard.markCompletedPrefix}${task.title}${t.tasksCard.markCompletedSuffix}`;

            return (
              <li key={taskKey} className="df-task-row cr-surface-recessed">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isCompleted}
                  aria-busy={isUpdating}
                  className={`df-task-checkbox${isCompleted ? ' df-task-checkbox--checked' : ''}${
                    isUpdating ? ' df-task-checkbox--loading' : ''
                  }`}
                  onClick={() => {
                    if (!isToggleDisabled && actualTaskId) {
                      onToggleTask(actualTaskId);
                    }
                  }}
                  disabled={isToggleDisabled}
                  aria-label={checkboxLabel}
                >
                  {isUpdating ? (
                    <Loader2
                      size={12}
                      className="df-state-spinner df-task-checkbox-spinner"
                      aria-hidden="true"
                    />
                  ) : (
                    isCompleted && <Check size={12} strokeWidth={3} aria-hidden="true" />
                  )}
                </button>

                <div className="df-task-content">
                  <span
                    className={`df-task-title${isCompleted ? ' df-task-title--done' : ''}`}
                  >
                    <bdi>{task.title}</bdi>
                  </span>

                  {description && (
                    <p className="df-task-description">
                      <bdi>{description}</bdi>
                    </p>
                  )}

                  {checklistItems.length > 0 && (
                    <div className="df-task-checklist">
                      <div className="df-task-checklist-summary">
                        <span>{t.tasksCard.checklistLabel}</span>
                        <span className="df-task-checklist-count">
                          {formatRatio(
                            completedChecklistCount,
                            checklistItems.length,
                            language
                          )}
                        </span>
                      </div>
                      <ul className="df-task-checklist-preview">
                        {checklistItems.map((item, itemIndex) => {
                          const checklistItemId = item.id;
                          const isChecklistUpdating = isChecklistItemUpdating(
                            updatingChecklistItemKeys,
                            actualTaskId,
                            checklistItemId
                          );
                          const isChecklistToggleDisabled =
                            !onToggleChecklistItem ||
                            !actualTaskId ||
                            !checklistItemId ||
                            isChecklistUpdating ||
                            isThisDeleting;
                          const checklistCheckboxId = `${checklistScopeId}-${index}-${itemIndex}`;
                          const checklistCheckboxLabel = item.isCompleted
                            ? `${t.tasksCard.markChecklistPendingPrefix}${item.title}${t.tasksCard.markChecklistPendingSuffix}`
                            : `${t.tasksCard.markChecklistCompletedPrefix}${item.title}${t.tasksCard.markChecklistCompletedSuffix}`;

                          return (
                            <li
                              key={item.id ?? `${taskKey}-chk-${itemIndex}`}
                              className={`df-task-checklist-preview-item${
                                item.isCompleted
                                  ? ' df-task-checklist-preview-item--done'
                                  : ''
                              }`}
                            >
                              <button
                                id={checklistCheckboxId}
                                type="button"
                                role="checkbox"
                                aria-checked={item.isCompleted}
                                aria-busy={isChecklistUpdating}
                                className={`df-task-checkbox df-task-checklist-checkbox${
                                  item.isCompleted ? ' df-task-checkbox--checked' : ''
                                }${
                                  isChecklistUpdating
                                    ? ' df-task-checkbox--loading'
                                    : ''
                                }`}
                                onClick={() => {
                                  if (
                                    !isChecklistToggleDisabled &&
                                    actualTaskId &&
                                    checklistItemId
                                  ) {
                                    onToggleChecklistItem(
                                      actualTaskId,
                                      checklistItemId
                                    );
                                  }
                                }}
                                disabled={isChecklistToggleDisabled}
                                aria-label={checklistCheckboxLabel}
                              >
                                {isChecklistUpdating ? (
                                  <Loader2
                                    size={10}
                                    className="df-state-spinner df-task-checkbox-spinner"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  item.isCompleted && (
                                    <Check
                                      size={10}
                                      strokeWidth={3}
                                      aria-hidden="true"
                                    />
                                  )
                                )}
                              </button>
                              <label
                                htmlFor={checklistCheckboxId}
                                className={`df-task-checklist-item-label${
                                  isChecklistToggleDisabled
                                    ? ' df-task-checklist-item-label--disabled'
                                    : ''
                                }`}
                              >
                                <bdi>{item.title}</bdi>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {metaParts.length > 0 && (
                    <span className="df-task-meta">
                      {metaParts.map((part, partIndex) => (
                        <span key={`${taskKey}-meta-${partIndex}`}>
                          {partIndex > 0 ? ' · ' : null}
                          <bdi>{part}</bdi>
                        </span>
                      ))}
                    </span>
                  )}
                </div>

                {hasTrailingSlot && (
                  <div className="df-task-actions">
                    {hasPriority && (
                      <span
                        className={`df-priority-dot df-priority-dot--${task.priority}`}
                        title={`${task.priority} ${t.tasksCard.prioritySuffix}`}
                      />
                    )}
                    {onRequestEdit && (
                      <button
                        type="button"
                        className="df-task-edit-btn cr-control"
                        onClick={() => {
                          if (!isActionDisabled) {
                            onRequestEdit(task);
                          }
                        }}
                        disabled={isActionDisabled}
                        aria-label={`${t.tasksCard.editAction}: ${displayTitle}`}
                        aria-busy={isThisEditing}
                        title={t.tasksCard.editAction}
                      >
                        {isThisEditing ? (
                          <Loader2
                            size={14}
                            className="df-state-spinner"
                            aria-hidden="true"
                          />
                        ) : (
                          <Pencil size={14} aria-hidden="true" />
                        )}
                      </button>
                    )}
                    {onRequestDelete && (
                      <button
                        type="button"
                        className="df-task-delete-btn cr-control"
                        onClick={() => {
                          if (!isActionDisabled) {
                            onRequestDelete(task);
                          }
                        }}
                        disabled={isActionDisabled}
                        aria-label={`${t.tasksCard.deleteAction}: ${displayTitle}`}
                        aria-busy={isThisDeleting}
                        title={t.tasksCard.deleteAction}
                      >
                        {isThisDeleting ? (
                          <Loader2
                            size={14}
                            className="df-state-spinner"
                            aria-hidden="true"
                          />
                        ) : (
                          <Trash2 size={14} aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="df-empty-state">
          <p>{resolvedEmptyMessage}</p>
        </div>
      )}
    </section>
  );
});
