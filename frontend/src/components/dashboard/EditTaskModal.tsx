import { useCallback, useMemo } from 'react';
import { Pencil } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import {
  getTaskIdentifier,
  type ToggleChecklistStatusOutcome,
} from '../../services/taskService';
import type { TaskItem } from '../../types/dashboard';
import {
  getTaskDisplayId,
  normalizeDisplayChecklist,
} from '../../utils/taskDisplay';
import { TaskFormModal, type EditTaskFormPayload } from './CreateTaskModal';

export interface EditTaskModalProps {
  task: TaskItem | null;
  onClose: () => void;
  onSubmit: (task: TaskItem, payload: EditTaskFormPayload) => Promise<void>;
  onToggleChecklistStatus?: (
    taskId: string,
    checklistId: string
  ) => Promise<ToggleChecklistStatusOutcome>;
}

const EDIT_TASK_ICON = <Pencil size={16} />;

/**
 * Minimal Crystal modal dialog for editing an existing main Task's title, description, and checklist items.
 */
export function EditTaskModal({
  task,
  onClose,
  onSubmit,
  onToggleChecklistStatus,
}: EditTaskModalProps) {
  const { t } = usePreferences();

  const errorMessages = useMemo(
    () => ({
      serverError: t.states.errorServer,
      networkError: t.editTaskModal.networkError,
      fallbackError: t.editTaskModal.errorFallback,
      notFoundError: t.editTaskModal.notFoundError,
      conflictError: t.editTaskModal.conflictError,
    }),
    [
      t.editTaskModal.conflictError,
      t.editTaskModal.errorFallback,
      t.editTaskModal.networkError,
      t.editTaskModal.notFoundError,
      t.states.errorServer,
    ]
  );

  const handleSubmit = useCallback(
    (payload: EditTaskFormPayload) => {
      if (!task) {
        return Promise.reject(new Error(t.editTaskModal.errorFallback));
      }
      return onSubmit(task, payload);
    },
    [onSubmit, t.editTaskModal.errorFallback, task]
  );

  const resolvedTaskId = task
    ? (getTaskIdentifier(task) ?? getTaskDisplayId(task))
    : undefined;

  const handleToggleChecklistStatus = useMemo(() => {
    if (!onToggleChecklistStatus || !resolvedTaskId) {
      return undefined;
    }
    return (checklistId: string) =>
      onToggleChecklistStatus(resolvedTaskId, checklistId);
  }, [onToggleChecklistStatus, resolvedTaskId]);

  if (!task) {
    return null;
  }

  const initialTitle = typeof task.title === 'string' ? task.title : '';
  const initialDescription =
    typeof task.description === 'string' ? task.description : '';
  const initialChecklist = normalizeDisplayChecklist(task.checklist);
  const taskId = resolvedTaskId ?? 'task';
  const taskKey = `${taskId}:${initialTitle}:${initialDescription}:${JSON.stringify(initialChecklist)}`;

  return (
    <TaskFormModal
      key={taskKey}
      mode="edit"
      initialTitle={initialTitle}
      initialDescription={initialDescription}
      initialChecklist={initialChecklist}
      icon={EDIT_TASK_ICON}
      dialogTitle={t.editTaskModal.title}
      closeLabel={t.editTaskModal.closeLabel}
      titleLabel={t.editTaskModal.titleLabel}
      titlePlaceholder={t.editTaskModal.titlePlaceholder}
      descriptionLabel={t.editTaskModal.descriptionLabel}
      descriptionPlaceholder={t.editTaskModal.descriptionPlaceholder}
      checklistLabel={t.editTaskModal.checklistLabel}
      cancelLabel={t.editTaskModal.cancel}
      submitLabel={t.editTaskModal.submit}
      submittingLabel={t.editTaskModal.submitting}
      errorMessages={errorMessages}
      fallbackFocusSelector=".df-task-edit-btn"
      onClose={onClose}
      onEditSubmit={handleSubmit}
      onToggleChecklistStatus={handleToggleChecklistStatus}
    />
  );
}
