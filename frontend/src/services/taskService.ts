import axios, { AxiosError } from 'axios';
import type { TaskItem } from '../types/dashboard';
import { apiClient, parseBackendError } from './apiClient';

export interface TaskChecklistItem {
  id?: string;
  _id?: string;
  title?: string;
  text?: string;
  label?: string;
  completed?: boolean;
  isCompleted?: boolean;
  done?: boolean;
  [key: string]: unknown;
}

export type TaskChecklistEntry = string | TaskChecklistItem;

export interface CreateTaskPayload {
  title: string;
  description?: string;
  checklist?: TaskChecklistEntry[];
}

export interface CreatedTask {
  id?: string;
  title: string;
  description: string;
  checklist: TaskChecklistEntry[];
  completed?: boolean;
  status?: string;
  priority?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTaskResult {
  task: CreatedTask;
  message?: string;
}

export interface CreateTaskFallbackInput {
  title?: string;
  description?: string;
  checklist?: TaskChecklistEntry[];
}

export interface UpdateTaskStatusPayload {
  isCompleted: boolean;
}

export interface UpdatedTaskStatus {
  id?: string;
  completed: boolean;
  title?: string;
  description?: string;
  priority?: TaskItem['priority'];
  project?: string;
  dueLabel?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateTaskStatusResult {
  task: UpdatedTaskStatus;
  message?: string;
}

export interface DeleteTaskResult {
  deletedId?: string;
  message?: string;
}

export interface TaskErrorMessages {
  serverError: string;
  networkError: string;
  fallbackError: string;
  notFoundError?: string;
  conflictError?: string;
}

type UnknownRecord = Record<string, unknown>;

class TaskServerMessageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TaskServerMessageError';
  }
}

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readId(value: unknown): string | undefined {
  if (typeof value === 'string') return readString(value);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function readFirstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    const resolved = readString(value);
    if (resolved !== undefined) return resolved;
  }
  return undefined;
}

function readFirstId(...values: unknown[]): string | undefined {
  for (const value of values) {
    const resolved = readId(value);
    if (resolved !== undefined) return resolved;
  }
  return undefined;
}

function normalizeChecklist(checklist: unknown): TaskChecklistEntry[] {
  if (!Array.isArray(checklist)) {
    return [];
  }

  return checklist.filter(
    (item): item is TaskChecklistEntry =>
      typeof item === 'string' || isRecord(item)
  );
}

function readTaskCompleted(source: UnknownRecord): boolean | undefined {
  if (typeof source.completed === 'boolean') return source.completed;
  if (typeof source.isCompleted === 'boolean') return source.isCompleted;
  return undefined;
}

/**
 * Extracts the backend identifier (id or _id) from a TaskItem without inventing fallback IDs.
 */
export function getTaskIdentifier(task: Pick<TaskItem, 'id' | '_id'>): string | undefined {
  return readFirstId(task.id, task._id);
}

/**
 * Resolves the current completion state of a TaskItem.
 */
export function isTaskCompleted(
  task: Pick<TaskItem, 'completed' | 'isCompleted'>
): boolean {
  return Boolean(task.completed ?? task.isCompleted);
}

/**
 * Returns a shallow copy of a TaskItem with its main completion status updated while leaving checklist items untouched.
 */
export function setTaskCompleted(task: TaskItem, completed: boolean): TaskItem {
  return {
    ...task,
    completed,
    ...(task.isCompleted !== undefined ? { isCompleted: completed } : {}),
  };
}

/**
 * Merges a server-confirmed task status update onto an existing TaskItem without modifying checklist items.
 */
export function applyTaskStatusUpdate(
  task: TaskItem,
  updated: UpdatedTaskStatus
): TaskItem {
  return {
    ...setTaskCompleted(task, updated.completed),
    ...(updated.id ? { id: updated.id } : {}),
    ...(updated.title !== undefined ? { title: updated.title } : {}),
    ...(updated.description !== undefined ? { description: updated.description } : {}),
    ...(updated.priority !== undefined ? { priority: updated.priority } : {}),
    ...(updated.project !== undefined ? { project: updated.project } : {}),
    ...(updated.dueLabel !== undefined ? { dueLabel: updated.dueLabel } : {}),
    ...(updated.status !== undefined ? { status: updated.status } : {}),
    ...(updated.createdAt !== undefined ? { createdAt: updated.createdAt } : {}),
    ...(updated.updatedAt !== undefined ? { updatedAt: updated.updatedAt } : {}),
  };
}

/**
 * Removes a deleted task and its associated checklist items from a task list without modifying other tasks.
 */
export function removeTaskFromList(
  tasks: readonly TaskItem[],
  taskId: string
): TaskItem[] {
  const targetId = readId(taskId);
  if (!targetId) {
    return [...tasks];
  }

  return tasks.filter((item) => getTaskIdentifier(item) !== targetId);
}

function readTaskPriority(value: unknown): TaskItem['priority'] | undefined {
  const normalized = readString(value)?.toLowerCase();
  if (normalized === 'high' || normalized === 'medium' || normalized === 'low') {
    return normalized;
  }
  return undefined;
}

function extractTasksArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) {
    return raw;
  }

  if (!isRecord(raw)) {
    throw new Error('Invalid tasks response returned by the server.');
  }

  if (raw.success === false) {
    const serverMessage = readFirstString(raw.message, raw.error);
    if (serverMessage) {
      throw new TaskServerMessageError(serverMessage);
    }
    throw new Error('Failed to load tasks.');
  }

  if (Array.isArray(raw.data)) {
    return raw.data;
  }

  if (Array.isArray(raw.tasks)) {
    return raw.tasks;
  }

  if (Array.isArray(raw.items)) {
    return raw.items;
  }

  if (isRecord(raw.data)) {
    if (Array.isArray(raw.data.tasks)) {
      return raw.data.tasks;
    }
    if (Array.isArray(raw.data.items)) {
      return raw.data.items;
    }
  }

  if (
    raw.success === true &&
    raw.data == null &&
    raw.tasks == null &&
    raw.items == null
  ) {
    return [];
  }

  throw new Error('Invalid tasks response returned by the server.');
}

function normalizeTaskItem(rawItem: unknown): TaskItem | null {
  if (!isRecord(rawItem)) {
    return null;
  }

  const id = readFirstId(rawItem.id, rawItem._id);
  const title = readFirstString(rawItem.title, rawItem.name);

  if (!id && !title) {
    return null;
  }

  const description = typeof rawItem.description === 'string' ? rawItem.description : '';
  const checklist = normalizeChecklist(rawItem.checklist);
  const completed = readTaskCompleted(rawItem);
  const priority = readTaskPriority(rawItem.priority);
  const project = readString(rawItem.project);
  const dueLabel = readString(rawItem.dueLabel);
  const status = readString(rawItem.status);
  const createdAt = readString(rawItem.createdAt);
  const updatedAt = readString(rawItem.updatedAt);

  return {
    id: id ?? '',
    title: title ?? '',
    description,
    checklist,
    ...(completed !== undefined ? { completed } : {}),
    ...(priority ? { priority } : {}),
    ...(project ? { project } : {}),
    ...(dueLabel ? { dueLabel } : {}),
    ...(status ? { status } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

function extractTaskSource(raw: UnknownRecord): UnknownRecord {
  if (isRecord(raw.data)) {
    if (isRecord(raw.data.task) && raw.data.title === undefined) {
      return raw.data.task;
    }
    return raw.data;
  }

  if (isRecord(raw.task)) {
    return raw.task;
  }

  return raw;
}

function isAbortOrCancelError(error: unknown): boolean {
  return (
    axios.isCancel(error) ||
    (error instanceof Error &&
      (error.name === 'AbortError' || error.name === 'CanceledError'))
  );
}

function extractResponseFallbackMessage(rawData: unknown): string | undefined {
  if (isRecord(rawData)) {
    return readString(rawData.error);
  }

  if (typeof rawData === 'string' && !/^\s*</.test(rawData)) {
    return readString(rawData);
  }

  return undefined;
}

function resolvePropagatedAxiosMessage(
  error: AxiosError,
  defaultErrorMessage: string
): string {
  const parsed = parseBackendError(error);

  if (parsed.issueMessages.length > 0) {
    return parsed.issueMessages.join(', ');
  }

  if (parsed.hasServerMessage && parsed.message) {
    return parsed.message;
  }

  const fallbackResponseMessage = extractResponseFallbackMessage(error.response?.data);
  if (fallbackResponseMessage) {
    return fallbackResponseMessage;
  }

  if (parsed.isNetworkError) {
    return 'Unable to connect to the server. Please check your connection and try again.';
  }

  if (parsed.statusCode !== undefined && parsed.statusCode >= 500) {
    return 'An unexpected server error occurred. Please try again.';
  }

  return readString(error.message) ?? defaultErrorMessage;
}

function normalizeTaskRequestError(
  error: unknown,
  defaultErrorMessage: string
): unknown {
  if (isAbortOrCancelError(error) || error instanceof TaskServerMessageError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const propagatedMessage = resolvePropagatedAxiosMessage(
      error,
      defaultErrorMessage
    );
    if (propagatedMessage === error.message) {
      return error;
    }

    return new AxiosError(
      propagatedMessage,
      error.code,
      error.config,
      error.request,
      error.response
    );
  }

  if (error instanceof Error) {
    return error;
  }

  return new Error(
    typeof error === 'string' && error.trim() ? error.trim() : defaultErrorMessage
  );
}

/**
 * Normalizes a backend tasks list response into TaskItem[] without client-side filtering or mock data.
 */
export function parseTasksResponse(raw: unknown): TaskItem[] {
  const rawItems = extractTasksArray(raw);
  const tasks: TaskItem[] = [];

  for (const item of rawItems) {
    const normalized = normalizeTaskItem(item);
    if (normalized) {
      tasks.push(normalized);
    }
  }

  return tasks;
}

function extractTaskMutationEnvelope(
  raw: unknown,
  defaultFailureMessage: string
): {
  source: UnknownRecord;
  message?: string;
  hasExplicitConfirmation: boolean;
} {
  if (!isRecord(raw)) {
    throw new Error('Invalid task response returned by the server.');
  }

  if (raw.success === false) {
    const serverMessage = readFirstString(raw.message, raw.error);
    if (serverMessage) {
      throw new TaskServerMessageError(serverMessage);
    }
    throw new Error(defaultFailureMessage);
  }

  const source = extractTaskSource(raw);
  const message = readFirstString(
    raw.message,
    source !== raw ? source.message : undefined,
    isRecord(raw.data) && source !== raw.data ? raw.data.message : undefined
  );

  return {
    source,
    message,
    hasExplicitConfirmation: raw.success === true || Boolean(message),
  };
}

/**
 * Normalizes a backend task creation response into the created task data and optional API message.
 */
export function parseCreateTaskResponse(
  raw: unknown,
  fallback?: CreateTaskFallbackInput
): CreateTaskResult {
  const { source, message, hasExplicitConfirmation } = extractTaskMutationEnvelope(
    raw,
    'Failed to create task.'
  );

  const id = readFirstId(source.id, source._id);
  const title =
    readFirstString(source.title, source.name) ??
    (hasExplicitConfirmation ? readString(fallback?.title) : undefined);

  if (!title) {
    throw new Error('Invalid task response returned by the server.');
  }

  const description =
    typeof source.description === 'string'
      ? source.description
      : hasExplicitConfirmation && typeof fallback?.description === 'string'
        ? fallback.description
        : '';

  const checklist = Array.isArray(source.checklist)
    ? normalizeChecklist(source.checklist)
    : hasExplicitConfirmation && Array.isArray(fallback?.checklist)
      ? normalizeChecklist(fallback.checklist)
      : [];

  const completed = readTaskCompleted(source);
  const status = readString(source.status);
  const priority = readString(source.priority);
  const createdAt = readString(source.createdAt);
  const updatedAt = readString(source.updatedAt);

  return {
    task: {
      ...(id ? { id } : {}),
      title,
      description,
      checklist,
      ...(completed !== undefined ? { completed } : {}),
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(createdAt ? { createdAt } : {}),
      ...(updatedAt ? { updatedAt } : {}),
    },
    ...(message ? { message } : {}),
  };
}

/**
 * Normalizes a backend task status update response into the authoritative completion state and optional API message.
 */
export function parseUpdateTaskStatusResponse(
  raw: unknown,
  fallbackId?: string,
  fallbackIsCompleted?: boolean
): UpdateTaskStatusResult {
  const resolvedFallbackId = readId(fallbackId);

  if (
    raw === undefined ||
    raw === null ||
    (typeof raw === 'string' && raw.trim() === '')
  ) {
    if (typeof fallbackIsCompleted === 'boolean') {
      return {
        task: {
          ...(resolvedFallbackId ? { id: resolvedFallbackId } : {}),
          completed: fallbackIsCompleted,
        },
      };
    }
    throw new Error('Invalid task response returned by the server.');
  }

  const { source, message, hasExplicitConfirmation } = extractTaskMutationEnvelope(
    raw,
    'Failed to update task status.'
  );

  const id = readFirstId(source.id, source._id) ?? resolvedFallbackId;
  const serverCompleted =
    typeof source.isCompleted === 'boolean'
      ? source.isCompleted
      : typeof source.completed === 'boolean'
        ? source.completed
        : undefined;
  const completed =
    serverCompleted !== undefined
      ? serverCompleted
      : hasExplicitConfirmation && typeof fallbackIsCompleted === 'boolean'
        ? fallbackIsCompleted
        : undefined;

  if (completed === undefined) {
    throw new Error('Invalid task response returned by the server.');
  }

  const title = readFirstString(source.title, source.name);
  const description =
    typeof source.description === 'string' ? source.description : undefined;
  const priority = readTaskPriority(source.priority);
  const project = readString(source.project);
  const dueLabel = readString(source.dueLabel);
  const status = readString(source.status);
  const createdAt = readString(source.createdAt);
  const updatedAt = readString(source.updatedAt);

  return {
    task: {
      ...(id ? { id } : {}),
      completed,
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(project !== undefined ? { project } : {}),
      ...(dueLabel !== undefined ? { dueLabel } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(createdAt !== undefined ? { createdAt } : {}),
      ...(updatedAt !== undefined ? { updatedAt } : {}),
    },
    ...(message ? { message } : {}),
  };
}

/**
 * Normalizes a backend task deletion response, supporting 204 empty bodies and JSON confirmation payloads.
 */
export function parseDeleteTaskResponse(
  raw: unknown,
  fallbackId?: string
): DeleteTaskResult {
  const resolvedFallbackId = readId(fallbackId);

  if (
    raw === undefined ||
    raw === null ||
    (typeof raw === 'string' && raw.trim() === '')
  ) {
    return resolvedFallbackId ? { deletedId: resolvedFallbackId } : {};
  }

  if (!isRecord(raw)) {
    throw new Error('Invalid task response returned by the server.');
  }

  if (raw.success === false) {
    const serverMessage = readFirstString(raw.message, raw.error);
    if (serverMessage) {
      throw new TaskServerMessageError(serverMessage);
    }
    throw new Error('Failed to delete task.');
  }

  const nestedData = isRecord(raw.data) ? raw.data : undefined;
  const nestedTask = isRecord(raw.task)
    ? raw.task
    : nestedData && isRecord(nestedData.task)
      ? nestedData.task
      : undefined;

  const message = readFirstString(
    raw.message,
    nestedData?.message,
    nestedTask?.message
  );

  const payloadDeletedId = readFirstId(
    raw.deletedId,
    raw.id,
    raw._id,
    nestedData?.deletedId,
    nestedData?.id,
    nestedData?._id,
    nestedTask?.deletedId,
    nestedTask?.id,
    nestedTask?._id
  );

  const hasValidEnvelope =
    raw.success === true ||
    Boolean(message) ||
    Boolean(payloadDeletedId) ||
    'data' in raw ||
    'task' in raw;

  if (!hasValidEnvelope) {
    throw new Error('Invalid task response returned by the server.');
  }

  const deletedId = payloadDeletedId ?? resolvedFallbackId;

  return {
    ...(deletedId ? { deletedId } : {}),
    ...(message ? { message } : {}),
  };
}

/**
 * Resolves a task API error into a safe, caller-facing message while preserving 4xx validation messages.
 */
export function resolveTaskErrorMessage(
  error: unknown,
  messages: TaskErrorMessages
): string {
  if (error instanceof TaskServerMessageError) {
    return error.message;
  }

  if (!axios.isAxiosError(error)) {
    return messages.fallbackError;
  }

  const parsed = parseBackendError(error);

  if (parsed.statusCode !== undefined && parsed.statusCode >= 500) {
    return messages.serverError;
  }

  if (parsed.isNetworkError) {
    return messages.networkError;
  }

  if (parsed.fieldErrors.isCompleted) {
    return parsed.fieldErrors.isCompleted;
  }

  if (parsed.fieldErrors.title) {
    return parsed.fieldErrors.title;
  }

  if (parsed.fieldErrors.description) {
    return parsed.fieldErrors.description;
  }

  if (parsed.fieldErrors.checklist) {
    return parsed.fieldErrors.checklist;
  }

  const firstFieldError = Object.values(parsed.fieldErrors)[0];
  if (firstFieldError) {
    return firstFieldError;
  }

  if (parsed.issueMessages.length > 0) {
    return parsed.issueMessages.join(', ');
  }

  if (parsed.hasServerMessage && parsed.message) {
    return parsed.message;
  }

  const fallbackResponseMessage = extractResponseFallbackMessage(error.response?.data);
  if (fallbackResponseMessage) {
    return fallbackResponseMessage;
  }

  if (parsed.statusCode === 404 && messages.notFoundError) {
    return messages.notFoundError;
  }

  if (parsed.statusCode === 409 && messages.conflictError) {
    return messages.conflictError;
  }

  return messages.fallbackError;
}

/**
 * Retrieves the authenticated tasks list via GET /api/task with browser cookies included automatically.
 */
export async function getTasks(signal?: AbortSignal): Promise<TaskItem[]> {
  try {
    const response = await apiClient.get<unknown>('/task', {
      withCredentials: true,
      skipNotFoundInterceptor: true,
      ...(signal ? { signal } : {}),
    });

    return parseTasksResponse(response.data);
  } catch (error: unknown) {
    throw normalizeTaskRequestError(error, 'Failed to load tasks.');
  }
}

/**
 * Creates a task via POST /api/task with authenticated browser cookies included automatically.
 */
export async function createTask(
  payload: CreateTaskPayload,
  signal?: AbortSignal
): Promise<CreateTaskResult> {
  const title = typeof payload?.title === 'string' ? payload.title.trim() : '';
  const description =
    typeof payload?.description === 'string' ? payload.description.trim() : '';
  const checklist = normalizeChecklist(payload?.checklist);

  try {
    const response = await apiClient.post<unknown>(
      '/task',
      {
        title,
        description,
        checklist,
      },
      {
        withCredentials: true,
        skipNotFoundInterceptor: true,
        ...(signal ? { signal } : {}),
      }
    );

    return parseCreateTaskResponse(response.data, {
      title,
      description,
      checklist,
    });
  } catch (error: unknown) {
    throw normalizeTaskRequestError(error, 'Failed to create task.');
  }
}

/**
 * Updates a task's completion status via PUT /api/task/:id sending only { isCompleted }.
 */
export async function updateTaskStatus(
  id: string,
  payload: UpdateTaskStatusPayload,
  signal?: AbortSignal
): Promise<UpdateTaskStatusResult> {
  const taskId = readId(id);
  if (!taskId) {
    throw new Error('Task identifier is required.');
  }

  if (typeof payload?.isCompleted !== 'boolean') {
    throw new Error('Task completion status must be a boolean.');
  }

  const isCompleted = payload.isCompleted;

  try {
    const response = await apiClient.put<unknown>(
      `/task/${encodeURIComponent(taskId)}`,
      { isCompleted },
      {
        withCredentials: true,
        skipNotFoundInterceptor: true,
        ...(signal ? { signal } : {}),
      }
    );

    return parseUpdateTaskStatusResponse(response.data, taskId, isCompleted);
  } catch (error: unknown) {
    throw normalizeTaskRequestError(error, 'Failed to update task status.');
  }
}

/**
 * Deletes a main task via DELETE /api/task/:id with authenticated browser cookies included automatically.
 */
export async function deleteTask(
  id: string,
  signal?: AbortSignal
): Promise<DeleteTaskResult> {
  const taskId = readId(id);
  if (!taskId) {
    throw new Error('Task identifier is required.');
  }

  try {
    const response = await apiClient.delete<unknown>(
      `/task/${encodeURIComponent(taskId)}`,
      {
        withCredentials: true,
        skipNotFoundInterceptor: true,
        ...(signal ? { signal } : {}),
      }
    );

    return parseDeleteTaskResponse(response.data, taskId);
  } catch (error: unknown) {
    throw normalizeTaskRequestError(error, 'Failed to delete task.');
  }
}
