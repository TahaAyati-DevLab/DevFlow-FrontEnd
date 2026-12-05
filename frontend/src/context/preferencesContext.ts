import { createContext, useContext } from 'react';
import { TRANSLATIONS, type TranslationDictionary } from '../i18n/translations';
import type { LanguageCode, ThemeMode } from '../utils/preferencesStorage';

export interface PreferencesContextValue {
  theme: ThemeMode;
  language: LanguageCode;
  isRtl: boolean;
  t: TranslationDictionary;
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (language: LanguageCode) => void;
}

const DEFAULT_PREFERENCES: PreferencesContextValue = {
  theme: 'dark',
  language: 'en',
  isRtl: false,
  t: TRANSLATIONS.en,
  setTheme: () => {},
  setLanguage: () => {},
};

export const PreferencesContext = createContext<PreferencesContextValue>(DEFAULT_PREFERENCES);

/**
 * Reads active theme, language, RTL flag, and translations.
 */
export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
