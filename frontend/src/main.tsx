import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './styles/crystal.css';
import App from './App.tsx';
import {
  applyDocumentPreferences,
  getStoredLanguage,
  getStoredTheme,
} from './utils/preferencesStorage';

applyDocumentPreferences(getStoredTheme(), getStoredLanguage());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
