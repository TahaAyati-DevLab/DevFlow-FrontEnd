import axios from 'axios';
import type { CategoryItem } from '../types/dashboard';
import { apiClient, parseBackendError } from './apiClient';

export interface CreateCategoryPayload {
  title: string;
}

export interface CreateCategoryResult {
  category: CategoryItem;
  message?: string;
}

export interface CategoryErrorMessages {
  serverError: string;
  networkError: string;
  fallbackError: string;
}

type UnknownRecord = Record<string, unknown>;

class CategoryServerMessageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CategoryServerMessageError';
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

function generateFallbackCategoryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cat_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `cat_${Date.now().toString(36)}`;
}

function extractCategoriesArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) {
    return raw;
  }

  if (!isRecord(raw)) {
    throw new Error('Invalid categories response returned by the server.');
  }

  if (raw.success === false) {
    const serverMessage = readString(raw.message);
    if (serverMessage) {
      throw new CategoryServerMessageError(serverMessage);
    }
    throw new Error('Failed to load categories.');
  }

  if (Array.isArray(raw.data)) {
    return raw.data;
  }

  if (Array.isArray(raw.categories)) {
    return raw.categories;
  }

  if (Array.isArray(raw.items)) {
    return raw.items;
  }

  if (isRecord(raw.data)) {
    if (Array.isArray(raw.data.categories)) {
      return raw.data.categories;
    }
    if (Array.isArray(raw.data.items)) {
      return raw.data.items;
    }
  }

  if (
    raw.success === true &&
    raw.data == null &&
    raw.categories == null &&
    raw.items == null
  ) {
    return [];
  }

  throw new Error('Invalid categories response returned by the server.');
}

/**
 * Normalizes a backend categories list response into CategoryItem[] without adding mock or static data.
 */
export function parseCategoriesResponse(raw: unknown): CategoryItem[] {
  const rawItems = extractCategoriesArray(raw);
  const categories: CategoryItem[] = [];

  for (const item of rawItems) {
    if (!isRecord(item)) continue;
    const id = readId(item.id ?? item._id);
    const title = readString(item.title ?? item.name);
    if (!id && !title) continue;
    categories.push({
      id: id ?? '',
      title: title ?? '',
    });
  }

  return categories;
}

/**
 * Normalizes a backend category creation response into the created CategoryItem and API message.
 */
export function parseCreateCategoryResponse(
  raw: unknown,
  fallbackTitle?: string
): CreateCategoryResult {
  if (!isRecord(raw)) {
    throw new Error('Invalid category response returned by the server.');
  }

  if (raw.success === false) {
    const serverMessage = readString(raw.message);
    if (serverMessage) {
      throw new CategoryServerMessageError(serverMessage);
    }
    throw new Error('Failed to create category.');
  }

  const source = isRecord(raw.data)
    ? raw.data
    : isRecord(raw.category)
      ? raw.category
      : raw;

  const message =
    readString(raw.message) ??
    (source !== raw ? readString(source.message) : undefined);

  const id = readId(source.id ?? source._id);
  const hasExplicitConfirmation = raw.success === true || Boolean(message);
  const title =
    readString(source.title ?? source.name) ??
    (hasExplicitConfirmation ? readString(fallbackTitle) : undefined);

  if (!title) {
    throw new Error('Invalid category response returned by the server.');
  }

  return {
    category: {
      id: id ?? generateFallbackCategoryId(),
      title,
    },
    ...(message ? { message } : {}),
  };
}

/**
 * Resolves a category API error into a safe, user-facing message.
 * Prevents leaking technical details on 5xx or network failures while preserving backend 4xx messages.
 */
export function resolveCategoryErrorMessage(
  error: unknown,
  messages: CategoryErrorMessages
): string {
  if (error instanceof CategoryServerMessageError) {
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

  return messages.fallbackError;
}

/**
 * Retrieves all categories via GET /api/category with authenticated browser cookies included automatically.
 */
export async function getCategories(signal?: AbortSignal): Promise<CategoryItem[]> {
  const response = await apiClient.get<unknown>('/category', {
    withCredentials: true,
    skipNotFoundInterceptor: true,
    ...(signal ? { signal } : {}),
  });

  return parseCategoriesResponse(response.data);
}

/**
 * Creates a category via POST /api/category/ with authenticated browser cookies included automatically.
 */
export async function createCategory(
  payload: CreateCategoryPayload,
  signal?: AbortSignal
): Promise<CreateCategoryResult> {
  const title = payload.title.trim();

  const response = await apiClient.post<unknown>(
    '/category/',
    { title },
    {
      withCredentials: true,
      ...(signal ? { signal } : {}),
    }
  );

  return parseCreateCategoryResponse(response.data, title);
}
