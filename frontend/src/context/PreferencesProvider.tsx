import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import {
  applyDocumentPreferences,
  getStoredLanguage,
  getStoredTheme,
  saveStoredLanguage,
  saveStoredTheme,
  type LanguageCode,
  type ThemeMode,
} from '../utils/preferencesStorage';
import { PreferencesContext, type PreferencesContextValue } from './preferencesContext';

interface PreferencesProviderProps {
  children: ReactNode;
}

/**
 * Provides persistent Light/Dark theme and English/Persian RTL preferences app-wide.
 */
export function PreferencesProvider({ children }: PreferencesProviderProps) {
  const [theme, setThemeState] = useState<ThemeMode>(() => getStoredTheme());
  const [language, setLanguageState] = useState<LanguageCode>(() => getStoredLanguage());

  useEffect(() => {
    applyDocumentPreferences(theme, language);
  }, [theme, language]);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    saveStoredTheme(nextTheme);
    applyDocumentPreferences(nextTheme, getStoredLanguage());
  }, []);

  const setLanguage = useCallback((nextLanguage: LanguageCode) => {
    setLanguageState(nextLanguage);
    saveStoredLanguage(nextLanguage);
    applyDocumentPreferences(getStoredTheme(), nextLanguage);
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme,
      language,
      isRtl: language === 'fa',
      t: TRANSLATIONS[language],
      setTheme,
      setLanguage,
    }),
    [language, setLanguage, setTheme, theme]
  );

  return (
    <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
  );
}
