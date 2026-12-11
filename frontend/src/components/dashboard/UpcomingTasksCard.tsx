import { memo } from 'react';
import { AlertCircle, Check, Loader2, Plus, RefreshCw } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import type { TaskChecklistDisplayItem, TaskItem } from '../../types/dashboard';
import { formatRatio, toLocalizedDigits } from '../../utils/formatLocale';

export interface UpcomingTasksCardProps {
  tasks: TaskItem[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onToggleTask?: (taskId: string) => void;
  onCreateTask?: () => void;
  emptyMessage?: string;
}

interface NormalizedChecklistDisplay {
  id?: string;
  title: string;
  isCompleted: boolean;
}

function normalizeDisplayChecklist(
  checklist?: Array<string | TaskChecklistDisplayItem>
): NormalizedChecklistDisplay[] {
  if (!Array.isArray(checklist)) return [];

  const normalized: NormalizedChecklistDisplay[] = [];
  for (const item of checklist) {
    if (typeof item === 'string') {
      const title = item.trim();
      if (title) {
        normalized.push({ title, isCompleted: false });
      }
      continue;
    }

    if (!item || typeof item !== 'object') continue;
    const rawTitle = item.title ?? item.text ?? item.label;
    const title = typeof rawTitle === 'string' ? rawTitle.trim() : '';
    if (!title) continue;

    const isCompleted = Boolean(
      item.isCompleted ?? item.completed ?? item.done
    );
    const id =
      typeof item.id === 'string'
        ? item.id
        : typeof item._id === 'string'
          ? item._id
          : undefined;

    normalized.push({ id, title, isCompleted });
  }

  return normalized;
}

export const UpcomingTasksCard = memo(function UpcomingTasksCard({
  tasks,
  isLoading = false,
  errorMessage = null,
  onRetry,
  onToggleTask,
  onCreateTask,
  emptyMessage,
}: UpcomingTasksCardProps) {
  const { language, t } = usePreferences();
  const resolvedEmptyMessage = emptyMessage ?? t.tasksCard.empty;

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
            const taskId = task.id || task._id || `task-${index}`;
            const isCompleted = Boolean(task.completed ?? task.isCompleted);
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

            return (
              <li key={taskId} className="df-task-row cr-surface-recessed">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isCompleted}
                  className={`df-task-checkbox${isCompleted ? ' df-task-checkbox--checked' : ''}`}
                  onClick={() => onToggleTask?.(taskId)}
                  disabled={!onToggleTask}
                  aria-label={`Mark "${task.title}" as ${isCompleted ? 'incomplete' : 'complete'}`}
                >
                  {isCompleted && <Check size={12} strokeWidth={3} aria-hidden="true" />}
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
                        {checklistItems.map((item, itemIndex) => (
                          <li
                            key={item.id ?? `${taskId}-chk-${itemIndex}`}
                            className={`df-task-checklist-preview-item${
                              item.isCompleted
                                ? ' df-task-checklist-preview-item--done'
                                : ''
                            }`}
                          >
                            <span
                              className={`df-task-checklist-bullet${
                                item.isCompleted
                                  ? ' df-task-checklist-bullet--done'
                                  : ''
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
                  )}

                  {metaParts.length > 0 && (
                    <span className="df-task-meta">
                      {metaParts.map((part, partIndex) => (
                        <span key={`${taskId}-meta-${partIndex}`}>
                          {partIndex > 0 ? ' · ' : null}
                          <bdi>{part}</bdi>
                        </span>
                      ))}
                    </span>
                  )}
                </div>

                {hasPriority && (
                  <span
                    className={`df-priority-dot df-priority-dot--${task.priority}`}
                    title={`${task.priority} ${t.tasksCard.prioritySuffix}`}
                  />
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
