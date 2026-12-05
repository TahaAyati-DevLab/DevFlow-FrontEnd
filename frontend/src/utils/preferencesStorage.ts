export type ThemeMode = 'dark' | 'light';
export type LanguageCode = 'en' | 'fa';

const THEME_STORAGE_KEY = 'devflow_theme';
const LANGUAGE_STORAGE_KEY = 'devflow_language';

/**
 * Reads persisted theme preference safely (defaults to dark mode).
 */
export function getStoredTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'light' || raw === 'dark' ? raw : 'dark';
  } catch {
    return 'dark';
  }
}

/**
 * Persists user theme preference in browser storage.
 */
export function saveStoredTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage failures in restricted browser environments
  }
}

/**
 * Reads persisted language preference safely (defaults to English).
 */
export function getStoredLanguage(): LanguageCode {
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return raw === 'fa' || raw === 'en' ? raw : 'en';
  } catch {
    return 'en';
  }
}

/**
 * Persists user language preference in browser storage.
 */
export function saveStoredLanguage(language: LanguageCode): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Ignore storage failures in restricted browser environments
  }
}

/**
 * Synchronizes document root attributes for theme, language, and RTL direction.
 */
export function applyDocumentPreferences(theme: ThemeMode, language: LanguageCode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  root.lang = language;
  root.dir = language === 'fa' ? 'rtl' : 'ltr';
}
