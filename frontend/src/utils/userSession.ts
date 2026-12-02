import type { UserProfile } from '../types/dashboard';

const SESSION_KEY = 'devflow_user_profile';

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

function isValidUserProfile(value: unknown): value is UserProfile {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<UserProfile>;
  return (
    typeof candidate.email === 'string' &&
    candidate.email.trim().length > 0 &&
    isOptionalString(candidate.id) &&
    isOptionalString(candidate.name) &&
    isOptionalString(candidate.username)
  );
}

export function extractNameFromWelcomeMessage(message?: string): string | undefined {
  if (!message) return undefined;
  const match = message.trim().match(/^(.+?)\s+Welcome back[!.]?$/i);
  return match?.[1]?.trim() || undefined;
}

export function saveUserProfile(profile: UserProfile): UserProfile {
  const sanitized: UserProfile = {
    email: profile.email.trim(),
    ...(profile.id?.trim() ? { id: profile.id.trim() } : {}),
    ...(profile.name?.trim() ? { name: profile.name.trim() } : {}),
    ...(profile.username?.trim() ? { username: profile.username.trim() } : {}),
  };

  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage errors in restricted browser contexts
  }

  return sanitized;
}

export function getUserProfile(): UserProfile | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidUserProfile(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearUserProfile(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
