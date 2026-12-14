import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
} from 'axios';

declare module 'axios' {
  export interface AxiosRequestConfig {
    /**
     * When true, prevents HTTP 404 responses on this request from triggering
     * the global full-screen NotFoundPage view (e.g. login returning 404 for unknown user).
     */
    skipNotFoundInterceptor?: boolean;
    /**
     * When true, prevents HTTP 401 responses on this request from triggering
     * automatic Access Token renewal (e.g. login, register, verify-email, refresh-token).
     */
    skipAuthRefresh?: boolean;
    /**
     * Internal flag ensuring an unauthorized request is retried at most once after renewal.
     */
    _retryAfterRefresh?: boolean;
    /**
     * Internal timestamp recorded when the request was dispatched.
     */
    _dispatchedAt?: number;
  }
}

export interface ServerNotFoundDetail {
  statusCode: number;
  message: string;
  requestPath?: string;
}

type NotFoundHandler = (detail: ServerNotFoundDetail) => void;

const DEFAULT_NOT_FOUND_MESSAGE = 'The requested resource was not found.';

let activeNotFoundHandler: NotFoundHandler | null = null;
const attachedInstances = new WeakSet<AxiosInstance>();

/**
 * Registers the active UI handler invoked whenever the server responds with HTTP 404.
 */
export function registerNotFoundHandler(handler: NotFoundHandler | null): void {
  activeNotFoundHandler = handler;
}

function extractNotFoundMessage(data: unknown): string {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const candidate = (data as { message?: unknown }).message;
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return DEFAULT_NOT_FOUND_MESSAGE;
}

function extractRequestPath(error: AxiosError): string | undefined {
  const rawUrl = error.config?.url?.trim();
  const rawBase = error.config?.baseURL?.trim();

  if (!rawUrl && !rawBase) return undefined;
  if (rawUrl && /^https?:\/\//i.test(rawUrl)) {
    try {
      const parsed = new URL(rawUrl);
      return `${parsed.pathname}${parsed.search}`;
    } catch {
      return rawUrl;
    }
  }

  const base = rawBase ? rawBase.replace(/\/+$/, '') : '';
  const path = rawUrl ? (rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`) : '';
  return `${base}${path}` || undefined;
}

/**
 * Attaches a response interceptor that triggers the 404 view on server 404 responses.
 */
export function attachNotFoundInterceptor(instance: AxiosInstance): AxiosInstance {
  if (attachedInstances.has(instance)) {
    return instance;
  }

  attachedInstances.add(instance);
  instance.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 404 &&
        !error.config?.skipNotFoundInterceptor
      ) {
        activeNotFoundHandler?.({
          statusCode: 404,
          message: extractNotFoundMessage(error.response.data),
          requestPath: extractRequestPath(error),
        });
      }
      return Promise.reject(error);
    }
  );

  return instance;
}

attachNotFoundInterceptor(axios);

export interface BackendValidationIssue {
  field?: unknown;
  message?: unknown;
}

export interface BackendErrorData {
  success?: boolean;
  message?: unknown;
  errors?: unknown;
}

export interface ParsedBackendError {
  statusCode?: number;
  message: string;
  hasServerMessage: boolean;
  fieldErrors: Record<string, string>;
  issueMessages: string[];
  isNetworkError: boolean;
}

/**
 * Extracts field-level validation issues and the exact message returned by the backend.
 */
export function parseBackendError(error: unknown): ParsedBackendError {
  if (!axios.isAxiosError(error)) {
    return {
      message: error instanceof Error ? error.message : String(error),
      hasServerMessage: false,
      fieldErrors: {},
      issueMessages: [],
      isNetworkError: false,
    };
  }

  const isNetworkError = !error.response && !axios.isCancel(error);
  const statusCode = error.response?.status;
  const rawData = error.response?.data;
  const data: BackendErrorData | undefined =
    rawData && typeof rawData === 'object' && !Array.isArray(rawData)
      ? (rawData as BackendErrorData)
      : undefined;

  const fieldErrors: Record<string, string> = {};
  const issueMessages: string[] = [];

  if (Array.isArray(data?.errors)) {
    for (const item of data.errors) {
      if (typeof item === 'string') {
        const trimmedMessage = item.trim();
        if (trimmedMessage) {
          issueMessages.push(trimmedMessage);
        }
        continue;
      }
      if (!item || typeof item !== 'object') continue;
      const { field, message } = item as BackendValidationIssue;
      if (typeof message !== 'string' || !message.trim()) continue;
      const trimmedMessage = message.trim();
      issueMessages.push(trimmedMessage);
      if (typeof field === 'string' && field.trim() && !fieldErrors[field.trim()]) {
        fieldErrors[field.trim()] = trimmedMessage;
      }
    }
  } else if (data?.errors && typeof data.errors === 'object') {
    for (const [field, value] of Object.entries(data.errors as Record<string, unknown>)) {
      const candidate = Array.isArray(value)
        ? value.find((item): item is string => typeof item === 'string' && item.trim().length > 0)
        : typeof value === 'string'
          ? value
          : undefined;
      if (!candidate || !candidate.trim()) continue;
      const trimmedMessage = candidate.trim();
      issueMessages.push(trimmedMessage);
      if (field.trim() && !fieldErrors[field.trim()]) {
        fieldErrors[field.trim()] = trimmedMessage;
      }
    }
  }

  const backendMessage =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message.trim()
      : '';

  const hasServerMessage = Boolean(backendMessage || issueMessages.length > 0);

  return {
    statusCode,
    message: backendMessage || issueMessages.join(', ') || error.message,
    hasServerMessage,
    fieldErrors,
    issueMessages,
    isNetworkError,
  };
}

export interface AuthRefreshHooks {
  shouldSkipRefresh?: (config?: AxiosRequestConfig) => boolean;
  onProtectedResponseSuccess?: (config?: AxiosRequestConfig) => void;
  refreshForUnauthorizedRequest?: (error: AxiosError) => Promise<boolean>;
}

let activeAuthRefreshHooks: AuthRefreshHooks | null = null;
const attachedAuthRefreshInstances = new WeakSet<AxiosInstance>();

/**
 * Registers the centralized token refresh hooks invoked by Axios interceptors.
 */
export function registerAuthRefreshHooks(hooks: AuthRefreshHooks | null): void {
  activeAuthRefreshHooks = hooks;
}

/**
 * Attaches request/response interceptors that coordinate silent Access Token renewal on HTTP 401.
 */
export function attachAuthRefreshInterceptor(instance: AxiosInstance): AxiosInstance {
  if (attachedAuthRefreshInstances.has(instance)) {
    return instance;
  }

  attachedAuthRefreshInstances.add(instance);

  instance.interceptors.request.use((config) => {
    if (config._dispatchedAt === undefined) {
      config._dispatchedAt = Date.now();
    }
    return config;
  });

  instance.interceptors.response.use(
    (response) => {
      if (
        activeAuthRefreshHooks?.onProtectedResponseSuccess &&
        !response.config?.skipAuthRefresh &&
        !activeAuthRefreshHooks.shouldSkipRefresh?.(response.config)
      ) {
        activeAuthRefreshHooks.onProtectedResponseSuccess(response.config);
      }
      return response;
    },
    async (error: unknown) => {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 401 &&
        error.config &&
        !error.config._retryAfterRefresh &&
        !error.config.skipAuthRefresh &&
        activeAuthRefreshHooks?.refreshForUnauthorizedRequest &&
        !activeAuthRefreshHooks.shouldSkipRefresh?.(error.config)
      ) {
        const refreshed = await activeAuthRefreshHooks.refreshForUnauthorizedRequest(error);
        if (refreshed && !error.config.signal?.aborted) {
          const retryConfig: AxiosRequestConfig = {
            ...error.config,
            _retryAfterRefresh: true,
            _dispatchedAt: Date.now(),
            withCredentials: true,
          };
          return instance.request(retryConfig);
        }
      }

      return Promise.reject(error);
    }
  );

  return instance;
}

/**
 * Shared Axios client for DevFlow backend API calls.
 */
export const apiClient = attachAuthRefreshInterceptor(
  attachNotFoundInterceptor(
    axios.create({
      baseURL: '/api',
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  )
);
