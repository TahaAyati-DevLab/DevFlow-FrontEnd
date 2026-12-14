import { useCallback, useMemo } from 'react';
import { Pencil } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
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
}

const EDIT_TASK_ICON = <Pencil size={16} />;

/**
 * Minimal Crystal modal dialog for editing an existing main Task's title and description
 * while preserving checklist data unchanged.
 */
export function EditTaskModal({
  task,
  onClose,
  onSubmit,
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

  if (!task) {
    return null;
  }

  const initialTitle = typeof task.title === 'string' ? task.title : '';
  const initialDescription =
    typeof task.description === 'string' ? task.description : '';
  const readOnlyChecklist = normalizeDisplayChecklist(task.checklist);
  const taskId = getTaskDisplayId(task) ?? 'task';
  const taskKey = `${taskId}:${initialTitle}:${initialDescription}`;

  return (
    <TaskFormModal
      key={taskKey}
      mode="edit"
      initialTitle={initialTitle}
      initialDescription={initialDescription}
      readOnlyChecklist={readOnlyChecklist}
      icon={EDIT_TASK_ICON}
      dialogTitle={t.editTaskModal.title}
      closeLabel={t.editTaskModal.closeLabel}
      titleLabel={t.editTaskModal.titleLabel}
      titlePlaceholder={t.editTaskModal.titlePlaceholder}
      descriptionLabel={t.editTaskModal.descriptionLabel}
      descriptionPlaceholder={t.editTaskModal.descriptionPlaceholder}
      checklistLabel={t.editTaskModal.checklistLabel}
      checklistPreservedNote={t.editTaskModal.checklistPreservedNote}
      cancelLabel={t.editTaskModal.cancel}
      submitLabel={t.editTaskModal.submit}
      submittingLabel={t.editTaskModal.submitting}
      errorMessages={errorMessages}
      fallbackFocusSelector=".df-task-edit-btn"
      onClose={onClose}
      onEditSubmit={handleSubmit}
    />
  );
}
