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

export interface UpdateCategoryPayload {
  title: string;
}

export interface UpdateCategoryResult {
  category: CategoryItem;
  categories?: CategoryItem[];
  message?: string;
}

export interface RemoveCategoryResult {
  deletedId?: string;
  categories?: CategoryItem[];
  message?: string;
}

export interface CategoryErrorMessages {
  serverError: string;
  networkError: string;
  fallbackError: string;
  notFoundError?: string;
  conflictError?: string;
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

function normalizeCategoryItems(rawItems: unknown[]): CategoryItem[] {
  const categories: CategoryItem[] = [];

  for (const item of rawItems) {
    if (!isRecord(item)) continue;
    const id = readFirstId(item.id, item._id);
    const title = readFirstString(item.title, item.name);
    if (!id && !title) continue;
    categories.push({
      id: id ?? '',
      title: title ?? '',
    });
  }

  return categories;
}

/**
 * Extracts the backend identifier (id or _id) from a CategoryItem without inventing fallback IDs.
 */
export function getCategoryIdentifier(category: CategoryItem): string | undefined {
  const candidate = category as CategoryItem & { _id?: unknown };
  return readFirstId(category.id, candidate._id);
}

/**
 * Extracts a category's display title (supporting title or name) with an optional fallback.
 */
export function getCategoryTitle(category: CategoryItem, fallback = ''): string {
  const candidate = category as CategoryItem & { name?: unknown };
  return readFirstString(category.title, candidate.name) ?? fallback;
}

/**
 * Normalizes a backend categories list response into CategoryItem[] without adding mock or static data.
 */
export function parseCategoriesResponse(raw: unknown): CategoryItem[] {
  return normalizeCategoryItems(extractCategoriesArray(raw));
}

function extractCategoryMutationBase(
  raw: unknown,
  defaultFailMessage: string,
  fallbackTitle?: string
): {
  rawRecord: UnknownRecord;
  message?: string;
  id?: string;
  title?: string;
} {
  if (!isRecord(raw)) {
    throw new Error('Invalid category response returned by the server.');
  }

  if (raw.success === false) {
    const serverMessage = readString(raw.message);
    if (serverMessage) {
      throw new CategoryServerMessageError(serverMessage);
    }
    throw new Error(defaultFailMessage);
  }

  const source = isRecord(raw.data)
    ? raw.data
    : isRecord(raw.category)
      ? raw.category
      : raw;

  const message = readFirstString(
    raw.message,
    source !== raw ? source.message : undefined
  );

  const id = readFirstId(source.id, source._id);
  const hasExplicitConfirmation = raw.success === true || Boolean(message);
  const title =
    readFirstString(source.title, source.name) ??
    (hasExplicitConfirmation ? readString(fallbackTitle) : undefined);

  return { rawRecord: raw, message, id, title };
}

/**
 * Normalizes a backend category creation response into the created CategoryItem and API message.
 */
export function parseCreateCategoryResponse(
  raw: unknown,
  fallbackTitle?: string
): CreateCategoryResult {
  const { message, id, title } = extractCategoryMutationBase(
    raw,
    'Failed to create category.',
    fallbackTitle
  );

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

function extractCategoriesFromListPayload(raw: UnknownRecord): CategoryItem[] | undefined {
  if (Array.isArray(raw.categories)) {
    return normalizeCategoryItems(raw.categories);
  }
  if (Array.isArray(raw.items)) {
    return normalizeCategoryItems(raw.items);
  }
  if (isRecord(raw.data)) {
    if (Array.isArray(raw.data.categories)) {
      return normalizeCategoryItems(raw.data.categories);
    }
    if (Array.isArray(raw.data.items)) {
      return normalizeCategoryItems(raw.data.items);
    }
  }
  if (
    Array.isArray(raw.data) &&
    raw.data.some(
      (item) =>
        isRecord(item) &&
        Boolean(readId(item.id ?? item._id) || readString(item.title ?? item.name))
    )
  ) {
    return normalizeCategoryItems(raw.data);
  }
  return undefined;
}

/**
 * Normalizes a backend category update response into the updated CategoryItem, optional list, and API message.
 */
export function parseUpdateCategoryResponse(
  raw: unknown,
  fallbackId?: string,
  fallbackTitle?: string
): UpdateCategoryResult {
  const { rawRecord, message, id, title } = extractCategoryMutationBase(
    raw,
    'Failed to update category.',
    fallbackTitle
  );

  const categories = extractCategoriesFromListPayload(rawRecord);
  const resolvedId = id ?? readId(fallbackId);
  const matchedFromList =
    categories && resolvedId
      ? categories.find((item) => getCategoryIdentifier(item) === resolvedId)
      : undefined;
  const resolvedTitle = title ?? matchedFromList?.title;

  if (!resolvedId || !resolvedTitle) {
    throw new Error('Invalid category response returned by the server.');
  }

  return {
    category: {
      id: resolvedId,
      title: resolvedTitle,
    },
    ...(categories !== undefined ? { categories } : {}),
    ...(message ? { message } : {}),
  };
}

/**
 * Normalizes a backend category removal response, supporting 204 empty bodies,
 * status/message payloads, and optional updated category lists from the server.
 */
export function parseRemoveCategoryResponse(raw: unknown): RemoveCategoryResult {
  if (raw === undefined || raw === null) {
    return {};
  }

  if (typeof raw === 'string') {
    if (raw.trim() === '') {
      return {};
    }
    throw new Error('Invalid category response returned by the server.');
  }

  if (Array.isArray(raw)) {
    if (raw.every(isRecord)) {
      return { categories: normalizeCategoryItems(raw) };
    }
    throw new Error('Invalid category response returned by the server.');
  }

  if (!isRecord(raw)) {
    throw new Error('Invalid category response returned by the server.');
  }

  if (raw.success === false) {
    const serverMessage = readString(raw.message);
    if (serverMessage) {
      throw new CategoryServerMessageError(serverMessage);
    }
    throw new Error('Failed to remove category.');
  }

  const nestedData = isRecord(raw.data) ? raw.data : undefined;
  const nestedCategory = isRecord(raw.category) ? raw.category : undefined;

  const message = readFirstString(
    raw.message,
    nestedData?.message,
    nestedCategory?.message
  );

  const deletedId = readFirstId(
    raw.deletedId,
    raw.id,
    raw._id,
    nestedData?.deletedId,
    nestedData?.id,
    nestedData?._id,
    nestedCategory?.id,
    nestedCategory?._id
  );

  const categories = extractCategoriesFromListPayload(raw);

  return {
    ...(deletedId ? { deletedId } : {}),
    ...(categories !== undefined ? { categories } : {}),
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

  if (parsed.statusCode === 404 && messages.notFoundError) {
    return messages.notFoundError;
  }

  if (parsed.statusCode === 409 && messages.conflictError) {
    return messages.conflictError;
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

/**
 * Updates a category via PUT /api/category/update/:id with authenticated browser cookies included automatically.
 */
export async function updateCategory(
  id: string,
  payload: UpdateCategoryPayload,
  signal?: AbortSignal
): Promise<UpdateCategoryResult> {
  const categoryId = readId(id);
  if (!categoryId) {
    throw new Error('Category identifier is required.');
  }

  const title = payload.title.trim();

  const response = await apiClient.put<unknown>(
    `/category/update/${encodeURIComponent(categoryId)}`,
    { title },
    {
      withCredentials: true,
      skipNotFoundInterceptor: true,
      ...(signal ? { signal } : {}),
    }
  );

  return parseUpdateCategoryResponse(response.data, categoryId, title);
}

/**
 * Removes a category via DELETE /api/category/remove/:id with authenticated browser cookies included automatically.
 */
export async function removeCategory(
  id: string,
  signal?: AbortSignal
): Promise<RemoveCategoryResult> {
  const categoryId = readId(id);
  if (!categoryId) {
    throw new Error('Category identifier is required.');
  }

  const response = await apiClient.delete<unknown>(
    `/category/remove/${encodeURIComponent(categoryId)}`,
    {
      withCredentials: true,
      skipNotFoundInterceptor: true,
      ...(signal ? { signal } : {}),
    }
  );

  return parseRemoveCategoryResponse(response.data);
}
