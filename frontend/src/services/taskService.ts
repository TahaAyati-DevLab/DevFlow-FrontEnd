import axios, { AxiosError } from 'axios';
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
    (item): item is TaskChecklistEntry => item !== undefined && item !== null
  );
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

function resolvePropagatedAxiosMessage(error: AxiosError): string {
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

  return readString(error.message) ?? 'Failed to create task.';
}

function normalizeTaskRequestError(error: unknown): unknown {
  if (isAbortOrCancelError(error) || error instanceof TaskServerMessageError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const propagatedMessage = resolvePropagatedAxiosMessage(error);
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

  return new Error(typeof error === 'string' && error.trim() ? error.trim() : 'Failed to create task.');
}

/**
 * Normalizes a backend task creation response into the created task data and optional API message.
 */
export function parseCreateTaskResponse(
  raw: unknown,
  fallback?: CreateTaskFallbackInput
): CreateTaskResult {
  if (!isRecord(raw)) {
    throw new Error('Invalid task response returned by the server.');
  }

  if (raw.success === false) {
    const serverMessage = readFirstString(raw.message, raw.error);
    if (serverMessage) {
      throw new TaskServerMessageError(serverMessage);
    }
    throw new Error('Failed to create task.');
  }

  const source = extractTaskSource(raw);
  const message = readFirstString(
    raw.message,
    source !== raw ? source.message : undefined,
    isRecord(raw.data) && source !== raw.data ? raw.data.message : undefined
  );

  const id = readFirstId(source.id, source._id);
  const hasExplicitConfirmation = raw.success === true || Boolean(message);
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

  const completed =
    typeof source.completed === 'boolean'
      ? source.completed
      : typeof source.isCompleted === 'boolean'
        ? source.isCompleted
        : undefined;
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
    throw normalizeTaskRequestError(error);
  }
}
