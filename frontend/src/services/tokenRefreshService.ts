import axios, { type AxiosError, type AxiosRequestConfig } from 'axios';
import {
  apiClient,
  parseBackendError,
  registerAuthRefreshHooks,
} from './apiClient';
import { clearTransientLoginMessage } from '../utils/transientAuthNotice';

export const ACCESS_TOKEN_REFRESH_INTERVAL_MS = 14 * 60 * 1000;
export const NETWORK_RETRY_DELAYS_MS = [
  5_000,
  15_000,
  30_000,
  60_000,
  120_000,
] as const;
export const MAX_NETWORK_RETRY_DELAY_MS = 300_000;
export const DRIFT_CHECK_INTERVAL_MS = 60_000;

const MIN_NETWORK_RETRY_ON_RETURN_GAP_MS = 1_000;

const AUTH_SKIP_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/verify-email',
  '/auth/refresh-token',
]);

export type RefreshFailureReason =
  | 'success'
  | 'unauthorized'
  | 'network-error'
  | 'aborted';

export interface RefreshAttemptResult {
  refreshed: boolean;
  reason: RefreshFailureReason;
}

export interface TokenRefreshLifecycleOptions {
  onSessionExpired?: () => void;
  isProtectedRoute?: () => boolean;
}

export interface TokenRefreshStateSnapshot {
  isAuthenticated: boolean;
  isLifecycleMounted: boolean;
  hasScheduledTimer: boolean;
  hasInFlightRefresh: boolean;
  pendingNetworkRetry: boolean;
  networkRetryCount: number;
  nextRefreshAt: number | null;
  lastRefreshSucceededAt: number | null;
}

let isAuthenticated = false;
let isLifecycleMounted = false;
let sessionGeneration = 0;
let nextRefreshAt: number | null = null;
let lastRefreshSucceededAt: number | null = null;
let refreshTimerId: ReturnType<typeof globalThis.setTimeout> | null = null;
let driftCheckIntervalId: ReturnType<typeof globalThis.setInterval> | null = null;
let inFlightRefreshPromise: Promise<RefreshAttemptResult> | null = null;
let refreshAbortController: AbortController | null = null;
let networkRetryCount = 0;
let pendingNetworkRetry = false;
let lastNetworkFailureAt: number | null = null;
let onSessionExpiredHandler: (() => void) | null = null;
let isProtectedRouteCheck: (() => boolean) | null = null;
let lifecycleCleanupFns: Array<() => void> = [];

function unrefTimerIfSupported(handle: unknown): void {
  if (
    handle !== null &&
    typeof handle === 'object' &&
    'unref' in handle &&
    typeof (handle as { unref?: unknown }).unref === 'function'
  ) {
    (handle as { unref: () => void }).unref();
  }
}

function normalizeRequestPath(config?: AxiosRequestConfig): string {
  const rawUrl = config?.url?.trim();
  if (!rawUrl) return '';

  let path = rawUrl;
  if (/^https?:\/\//i.test(rawUrl)) {
    try {
      path = new URL(rawUrl).pathname;
    } catch {
      path = rawUrl;
    }
  }

  path = path.split(/[?#]/, 1)[0] ?? '';
  if (!path.startsWith('/')) {
    path = `/${path}`;
  }
  if (path === '/api') {
    return '/';
  }
  if (path.startsWith('/api/')) {
    path = path.slice(4);
  }
  if (path.length > 1) {
    path = path.replace(/\/+$/, '');
  }
  return path.toLowerCase();
}

function shouldSkipRefreshForConfig(config?: AxiosRequestConfig): boolean {
  if (config?.skipAuthRefresh) {
    return true;
  }
  const normalizedPath = normalizeRequestPath(config);
  return AUTH_SKIP_PATHS.has(normalizedPath);
}

function clearRefreshTimer(): void {
  if (refreshTimerId !== null) {
    globalThis.clearTimeout(refreshTimerId);
    refreshTimerId = null;
  }
}

function clearDriftCheckInterval(): void {
  if (driftCheckIntervalId !== null) {
    globalThis.clearInterval(driftCheckIntervalId);
    driftCheckIntervalId = null;
  }
}

function abortInFlightRefresh(): void {
  if (refreshAbortController) {
    refreshAbortController.abort();
    refreshAbortController = null;
  }
}

function scheduleRefreshTimer(delayMs: number): void {
  clearRefreshTimer();
  const safeDelayMs = Math.max(0, delayMs);
  refreshTimerId = globalThis.setTimeout(() => {
    refreshTimerId = null;
    void handleScheduledTimerTick();
  }, safeDelayMs);
  unrefTimerIfSupported(refreshTimerId);
}

function scheduleNextRefreshCycle(fromTimestamp = Date.now()): void {
  nextRefreshAt = fromTimestamp + ACCESS_TOKEN_REFRESH_INTERVAL_MS;
  scheduleRefreshTimer(ACCESS_TOKEN_REFRESH_INTERVAL_MS);
}

function ensureDriftCheckRunning(): void {
  if (!isLifecycleMounted || !isAuthenticated || driftCheckIntervalId !== null) {
    return;
  }

  driftCheckIntervalId = globalThis.setInterval(() => {
    if (!isAuthenticated || inFlightRefreshPromise) {
      return;
    }
    if (nextRefreshAt !== null && Date.now() >= nextRefreshAt) {
      void refreshAccessToken();
    }
  }, DRIFT_CHECK_INTERVAL_MS);
  unrefTimerIfSupported(driftCheckIntervalId);
}

function isExplicitFailurePayload(data: unknown): boolean {
  return Boolean(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data as { success?: unknown }).success === false
  );
}

function isTransientRefreshFailure(statusCode: number | undefined, isNetworkError: boolean): boolean {
  if (isNetworkError) {
    return true;
  }
  if (statusCode === undefined) {
    return false;
  }
  return statusCode === 429 || statusCode >= 500;
}

function resolveNetworkRetryDelay(retryAttemptIndex: number): number {
  if (retryAttemptIndex < NETWORK_RETRY_DELAYS_MS.length) {
    return NETWORK_RETRY_DELAYS_MS[retryAttemptIndex];
  }
  return MAX_NETWORK_RETRY_DELAY_MS;
}

function handleSessionExpired(expectedGeneration: number): void {
  if (expectedGeneration !== sessionGeneration) {
    return;
  }

  endAuthenticatedSession();
  clearTransientLoginMessage();
  onSessionExpiredHandler?.();
}

async function handleScheduledTimerTick(): Promise<void> {
  if (!isAuthenticated) {
    return;
  }

  if (pendingNetworkRetry) {
    await refreshAccessToken();
    return;
  }

  if (nextRefreshAt !== null) {
    const remainingMs = nextRefreshAt - Date.now();
    if (remainingMs > 0) {
      // Re-align timer to the exact 14-minute wall-clock deadline if fired early or drifted.
      scheduleRefreshTimer(remainingMs);
      return;
    }
  }

  await refreshAccessToken();
}

async function executeRefreshAttempt(
  attemptGeneration: number,
  controller: AbortController
): Promise<RefreshAttemptResult> {
  try {
    const response = await apiClient.post<unknown>('/auth/refresh-token', undefined, {
      withCredentials: true,
      skipNotFoundInterceptor: true,
      skipAuthRefresh: true,
      signal: controller.signal,
    });

    if (attemptGeneration !== sessionGeneration || controller.signal.aborted) {
      return { refreshed: false, reason: 'aborted' };
    }

    if (isExplicitFailurePayload(response?.data)) {
      handleSessionExpired(attemptGeneration);
      return { refreshed: false, reason: 'unauthorized' };
    }

    const now = Date.now();
    isAuthenticated = true;
    networkRetryCount = 0;
    pendingNetworkRetry = false;
    lastNetworkFailureAt = null;
    lastRefreshSucceededAt = now;
    scheduleNextRefreshCycle(now);
    ensureDriftCheckRunning();

    return { refreshed: true, reason: 'success' };
  } catch (error: unknown) {
    if (
      attemptGeneration !== sessionGeneration ||
      axios.isCancel(error) ||
      controller.signal.aborted
    ) {
      return { refreshed: false, reason: 'aborted' };
    }

    const parsed = parseBackendError(error);
    if (isTransientRefreshFailure(parsed.statusCode, parsed.isNetworkError)) {
      if (isAuthenticated) {
        pendingNetworkRetry = true;
        lastNetworkFailureAt = Date.now();
        const retryDelayMs = resolveNetworkRetryDelay(networkRetryCount);
        networkRetryCount += 1;

        const isOffline =
          typeof navigator !== 'undefined' && navigator.onLine === false;
        if (!isOffline || networkRetryCount <= NETWORK_RETRY_DELAYS_MS.length) {
          scheduleRefreshTimer(retryDelayMs);
        }
      }
      return { refreshed: false, reason: 'network-error' };
    }

    if (
      isAuthenticated ||
      parsed.statusCode === 401 ||
      parsed.statusCode === 403 ||
      parsed.statusCode === 400
    ) {
      handleSessionExpired(attemptGeneration);
    }

    return { refreshed: false, reason: 'unauthorized' };
  }
}

/**
 * Executes a single shared POST /api/auth/refresh-token request (via apiClient baseURL '/api').
 * Concurrent callers share the same in-flight promise so only one refresh request is dispatched.
 */
export function refreshAccessToken(): Promise<RefreshAttemptResult> {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  const attemptGeneration = sessionGeneration;
  const controller = new AbortController();
  refreshAbortController = controller;
  clearRefreshTimer();

  let currentAttempt: Promise<RefreshAttemptResult> | null = null;
  currentAttempt = executeRefreshAttempt(attemptGeneration, controller).finally(() => {
    if (refreshAbortController === controller) {
      refreshAbortController = null;
    }
    if (currentAttempt && inFlightRefreshPromise === currentAttempt) {
      inFlightRefreshPromise = null;
    }
  });

  inFlightRefreshPromise = currentAttempt;
  return currentAttempt;
}

/**
 * Starts (or resets) the 14-minute Access Token renewal cycle after successful authentication.
 */
export function startAuthenticatedSession(): void {
  sessionGeneration += 1;
  clearRefreshTimer();
  abortInFlightRefresh();
  inFlightRefreshPromise = null;

  const now = Date.now();
  isAuthenticated = true;
  networkRetryCount = 0;
  pendingNetworkRetry = false;
  lastNetworkFailureAt = null;
  lastRefreshSucceededAt = now;
  scheduleNextRefreshCycle(now);
  ensureDriftCheckRunning();
}

/**
 * Clears all scheduled timers, aborts any in-flight refresh, and ends frontend session tracking.
 */
export function endAuthenticatedSession(): void {
  sessionGeneration += 1;
  isAuthenticated = false;
  nextRefreshAt = null;
  lastRefreshSucceededAt = null;
  networkRetryCount = 0;
  pendingNetworkRetry = false;
  lastNetworkFailureAt = null;
  inFlightRefreshPromise = null;
  clearRefreshTimer();
  clearDriftCheckInterval();
  abortInFlightRefresh();
}

/**
 * Revalidates the session or realigns drifted timers when returning from tab inactivity, throttling, or sleep.
 */
export function revalidateSessionOnReturn(options?: {
  trigger?: 'visibility' | 'focus' | 'pageshow' | 'online' | 'resume';
  persisted?: boolean;
}): void {
  const trigger = options?.trigger ?? 'visibility';
  const persisted = Boolean(options?.persisted);

  if (isProtectedRouteCheck && !isProtectedRouteCheck()) {
    return;
  }

  if (!isAuthenticated) {
    if (persisted && isLifecycleMounted) {
      void refreshAccessToken();
    }
    return;
  }

  if (inFlightRefreshPromise) {
    return;
  }

  if (pendingNetworkRetry) {
    const recentlyFailed =
      lastNetworkFailureAt !== null &&
      Date.now() - lastNetworkFailureAt < MIN_NETWORK_RETRY_ON_RETURN_GAP_MS;
    if (trigger === 'online' || !recentlyFailed) {
      void refreshAccessToken();
    }
    return;
  }

  if (persisted) {
    void refreshAccessToken();
    return;
  }

  if (nextRefreshAt === null) {
    scheduleNextRefreshCycle(Date.now());
    return;
  }

  const remainingMs = nextRefreshAt - Date.now();
  if (remainingMs <= 0) {
    void refreshAccessToken();
    return;
  }

  // Realign the timeout to wall-clock time so background throttling or OS sleep cannot delay renewal.
  scheduleRefreshTimer(remainingMs);
}

function handleProtectedResponseSuccess(): void {
  if (!isLifecycleMounted || isAuthenticated) {
    return;
  }
  if (isProtectedRouteCheck && !isProtectedRouteCheck()) {
    return;
  }

  const now = Date.now();
  isAuthenticated = true;
  networkRetryCount = 0;
  pendingNetworkRetry = false;
  lastNetworkFailureAt = null;
  lastRefreshSucceededAt = now;
  scheduleNextRefreshCycle(now);
  ensureDriftCheckRunning();
}

async function refreshForUnauthorizedRequest(error: AxiosError): Promise<boolean> {
  const dispatchedAt = error.config?._dispatchedAt;
  if (
    dispatchedAt !== undefined &&
    lastRefreshSucceededAt !== null &&
    dispatchedAt < lastRefreshSucceededAt &&
    isAuthenticated
  ) {
    return true;
  }

  const result = await refreshAccessToken();
  return result.refreshed;
}

function detachLifecycleListeners(): void {
  for (const cleanup of lifecycleCleanupFns) {
    cleanup();
  }
  lifecycleCleanupFns = [];
}

/**
 * Attaches browser visibility, focus, page-lifecycle, and connectivity listeners for the app root.
 */
export function mountTokenRefreshLifecycle(
  options: TokenRefreshLifecycleOptions = {}
): void {
  detachLifecycleListeners();
  onSessionExpiredHandler = options.onSessionExpired ?? null;
  isProtectedRouteCheck = options.isProtectedRoute ?? null;
  isLifecycleMounted = true;

  if (typeof document !== 'undefined') {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        revalidateSessionOnReturn({ trigger: 'visibility' });
      }
    };
    const onResume = () => {
      revalidateSessionOnReturn({ trigger: 'resume' });
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('resume', onResume);
    lifecycleCleanupFns.push(() => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('resume', onResume);
    });
  }

  if (typeof window !== 'undefined') {
    const onFocus = () => {
      revalidateSessionOnReturn({ trigger: 'focus' });
    };
    const onPageShow = (event: PageTransitionEvent) => {
      revalidateSessionOnReturn({
        trigger: 'pageshow',
        persisted: event.persisted,
      });
    };
    const onOnline = () => {
      revalidateSessionOnReturn({ trigger: 'online' });
    };

    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('online', onOnline);
    lifecycleCleanupFns.push(() => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('online', onOnline);
    });
  }

  ensureDriftCheckRunning();
}

/**
 * Cleans up lifecycle listeners and clears all active renewal timers when the app unmounts.
 */
export function unmountTokenRefreshLifecycle(): void {
  detachLifecycleListeners();
  isLifecycleMounted = false;
  onSessionExpiredHandler = null;
  isProtectedRouteCheck = null;
  endAuthenticatedSession();
}

/**
 * Returns a read-only snapshot of internal renewal scheduling state (used in automated testing).
 */
export function getTokenRefreshStateSnapshot(): TokenRefreshStateSnapshot {
  return {
    isAuthenticated,
    isLifecycleMounted,
    hasScheduledTimer: refreshTimerId !== null,
    hasInFlightRefresh: inFlightRefreshPromise !== null,
    pendingNetworkRetry,
    networkRetryCount,
    nextRefreshAt,
    lastRefreshSucceededAt,
  };
}

/**
 * Resets all renewal timers and lifecycle state (used in automated testing).
 */
export function resetTokenRefreshServiceForTests(): void {
  unmountTokenRefreshLifecycle();
}

registerAuthRefreshHooks({
  shouldSkipRefresh: shouldSkipRefreshForConfig,
  onProtectedResponseSuccess: handleProtectedResponseSuccess,
  refreshForUnauthorizedRequest,
});
