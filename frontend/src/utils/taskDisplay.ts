import type { TaskChecklistDisplayItem, TaskItem } from '../types/dashboard';

export interface NormalizedChecklistDisplay {
  id?: string;
  title: string;
  isCompleted: boolean;
}

export interface DraftChecklistItem {
  id: string;
  title: string;
  isCompleted: boolean;
}

export type TaskChecklistPayloadItem = {
  title: string;
  isCompleted: boolean;
};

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

function readChecklistId(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

/**
 * Normalizes heterogeneous backend checklist entries into a consistent display shape.
 */
export function normalizeDisplayChecklist(
  checklist?: readonly (string | TaskChecklistDisplayItem)[]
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
    const id = readChecklistId(item.id) ?? readChecklistId(item._id);

    normalized.push({ id, title, isCompleted });
  }

  return normalized;
}

/**
 * Converts existing backend checklist entries into isolated editable draft items with unique local IDs.
 */
export function createDraftChecklistItems(
  checklist?: readonly (string | TaskChecklistDisplayItem)[]
): DraftChecklistItem[] {
  return normalizeDisplayChecklist(checklist).map((item, index) => ({
    id: `init_chk_${index}`,
    title: item.title,
    isCompleted: item.isCompleted,
  }));
}

/**
 * Appends a new non-empty checklist draft item while leaving existing items untouched.
 */
export function addDraftChecklistItem(
  items: readonly DraftChecklistItem[],
  rawTitle: string,
  itemId: string
): DraftChecklistItem[] {
  const title = rawTitle.trim();
  if (!title) {
    return [...items];
  }

  return [
    ...items,
    {
      id: itemId,
      title,
      isCompleted: false,
    },
  ];
}

/**
 * Toggles the completion status of a single checklist draft item without affecting other items.
 */
export function toggleDraftChecklistItem(
  items: readonly DraftChecklistItem[],
  itemId: string
): DraftChecklistItem[] {
  return items.map((item) =>
    item.id === itemId ? { ...item, isCompleted: !item.isCompleted } : item
  );
}

/**
 * Sets the completion status of a single checklist draft item without affecting other items.
 */
export function setDraftChecklistItemCompleted(
  items: readonly DraftChecklistItem[],
  itemId: string,
  isCompleted: boolean
): DraftChecklistItem[] {
  return items.map((item) =>
    item.id === itemId ? { ...item, isCompleted } : item
  );
}

/**
 * Updates the title of a single checklist draft item while preserving its completion status and other items.
 */
export function updateDraftChecklistItemTitle(
  items: readonly DraftChecklistItem[],
  itemId: string,
  nextTitle: string
): DraftChecklistItem[] {
  return items.map((item) =>
    item.id === itemId ? { ...item, title: nextTitle } : item
  );
}

/**
 * Removes a single checklist draft item by ID while leaving remaining items untouched.
 */
export function removeDraftChecklistItem(
  items: readonly DraftChecklistItem[],
  itemId: string
): DraftChecklistItem[] {
  return items.filter((item) => item.id !== itemId);
}

/**
 * Serializes draft checklist items into clean backend payload entries, omitting empty titles.
 */
export function serializeDraftChecklist(
  items: readonly DraftChecklistItem[]
): TaskChecklistPayloadItem[] {
  const serialized: TaskChecklistPayloadItem[] = [];
  for (const item of items) {
    const title = item.title.trim();
    if (!title) continue;
    serialized.push({
      title,
      isCompleted: Boolean(item.isCompleted),
    });
  }
  return serialized;
}
