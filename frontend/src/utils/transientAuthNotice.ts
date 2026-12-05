export const LOGIN_WELCOME_DURATION_MS = 5000;

export interface TransientAuthNotice {
  id: number;
  message: string;
}

interface StoredAuthNotice extends TransientAuthNotice {
  activatedAt: number | null;
}

let pendingNotice: StoredAuthNotice | null = null;
let nextNoticeId = 0;

/**
 * Stores a one-time, in-memory login success message.
 * Because it is never persisted to browser storage or history state,
 * it automatically vanishes on page refresh.
 */
export function setTransientLoginMessage(message?: string): void {
  nextNoticeId += 1;
  pendingNotice = {
    id: nextNoticeId,
    message: message?.trim() || 'Welcome back',
    activatedAt: null,
  };
}

/**
 * Reads the currently pending in-memory login notice without starting its timer.
 */
export function readTransientLoginMessage(): TransientAuthNotice | null {
  if (!pendingNotice) return null;

  if (
    pendingNotice.activatedAt !== null &&
    Date.now() - pendingNotice.activatedAt >= LOGIN_WELCOME_DURATION_MS
  ) {
    pendingNotice = null;
    return null;
  }

  return {
    id: pendingNotice.id,
    message: pendingNotice.message,
  };
}

/**
 * Starts (or resumes under React StrictMode) the 5-second countdown for the active notice.
 */
export function startTransientLoginCountdown(id: number): number {
  if (!pendingNotice || pendingNotice.id !== id) {
    return 0;
  }

  if (pendingNotice.activatedAt === null) {
    pendingNotice.activatedAt = Date.now();
  }

  const elapsed = Date.now() - pendingNotice.activatedAt;
  const remainingMs = LOGIN_WELCOME_DURATION_MS - elapsed;
  if (remainingMs <= 0) {
    pendingNotice = null;
    return 0;
  }

  return remainingMs;
}

/**
 * Clears the pending login notice (optionally matching a specific notice ID).
 */
export function clearTransientLoginMessage(id?: number): void {
  if (!pendingNotice) return;
  if (id === undefined || pendingNotice.id === id) {
    pendingNotice = null;
  }
}

/**
 * Clears an already-displayed notice when leaving the dashboard route so it never reappears.
 */
export function clearActivatedTransientLoginMessage(): void {
  if (pendingNotice && pendingNotice.activatedAt !== null) {
    pendingNotice = null;
  }
}
