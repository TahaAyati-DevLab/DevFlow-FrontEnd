import type { TaskChecklistDisplayItem, TaskItem } from '../types/dashboard';

export interface NormalizedChecklistDisplay {
  id?: string;
  title: string;
  isCompleted: boolean;
}

/**
 * Extracts a trimmed task identifier from id or _id without fabricating fallback values.
 */
export function getTaskDisplayId(
  task: Pick<TaskItem, 'id' | '_id'>
): string | undefined {
  if (typeof task.id === 'string' && task.id.trim()) {
    return task.id.trim();
  }
  if (typeof task._id === 'string' && task._id.trim()) {
    return task._id.trim();
  }
  return undefined;
}

/**
 * Extracts a task's display title with an optional fallback label.
 */
export function getTaskDisplayTitle(
  task: Pick<TaskItem, 'title'>,
  fallback = ''
): string {
  if (typeof task.title === 'string' && task.title.trim()) {
    return task.title.trim();
  }
  return fallback;
}

/**
 * Normalizes heterogeneous backend checklist entries into a consistent read-only display shape.
 */
export function normalizeDisplayChecklist(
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
