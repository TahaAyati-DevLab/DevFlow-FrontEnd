import type { CategoryItem } from '../types/dashboard';

export interface CreateCategoryPayload {
  title: string;
}

const MOCK_REQUEST_DELAY_MS = 180;

function createAbortError(): Error {
  const error = new Error('Category request was canceled.');
  error.name = 'AbortError';
  return error;
}

function generateFallbackCategoryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cat_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `cat_${Date.now().toString(36)}`;
}

/**
 * Category API service boundary.
 * Uses local mock creation until dedicated backend category endpoints are introduced.
 */
export async function createCategory(
  payload: CreateCategoryPayload,
  signal?: AbortSignal
): Promise<CategoryItem> {
  if (signal?.aborted) {
    throw createAbortError();
  }

  const title = payload.title.trim();

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort);
      resolve();
    }, MOCK_REQUEST_DELAY_MS);

    function handleAbort() {
      clearTimeout(timer);
      reject(createAbortError());
    }

    signal?.addEventListener('abort', handleAbort, { once: true });
  });

  return {
    id: generateFallbackCategoryId(),
    title,
  };
}
