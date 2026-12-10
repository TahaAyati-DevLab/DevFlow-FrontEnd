import { memo } from 'react';
import { Globe, Moon, Sun } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import type { UserProfile } from '../../types/dashboard';

interface SettingsSectionProps {
  user?: UserProfile;
}

/**
 * Workspace settings view with persistent Theme (Dark/Light), Language (EN/FA RTL),
 * and authenticated user profile details.
 */
export const SettingsSection = memo(function SettingsSection({
  user,
}: SettingsSectionProps) {
  const { theme, language, t, setTheme, setLanguage } = usePreferences();

  return (
    <div className="df-settings-stack">
      <section className="df-card cr-surface" aria-labelledby="preferences-heading">
        <div className="df-card-header">
          <div>
            <h2 id="preferences-heading" className="df-card-title">
              {t.settings.appearanceHeading}
            </h2>
            <p className="df-card-subtitle">{t.settings.appearanceSubtitle}</p>
          </div>
        </div>

        <div className="df-preferences-grid">
          <div className="df-preference-block cr-surface-recessed">
            <span id="theme-group-label" className="df-preference-label">
              {t.settings.themeLabel}
            </span>
            <div
              className="df-preference-options"
              role="radiogroup"
              aria-labelledby="theme-group-label"
            >
              <button
                type="button"
                role="radio"
                aria-checked={theme === 'dark'}
                className={`df-pref-btn cr-control${theme === 'dark' ? ' df-pref-btn--active' : ''}`}
                onClick={() => setTheme('dark')}
              >
                <Moon size={15} aria-hidden="true" />
                <span>{t.settings.darkMode}</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={theme === 'light'}
                className={`df-pref-btn cr-control${theme === 'light' ? ' df-pref-btn--active' : ''}`}
                onClick={() => setTheme('light')}
              >
                <Sun size={15} aria-hidden="true" />
                <span>{t.settings.lightMode}</span>
              </button>
            </div>
          </div>

          <div className="df-preference-block cr-surface-recessed">
            <span id="language-group-label" className="df-preference-label">
              {t.settings.languageLabel}
            </span>
            <div
              className="df-preference-options"
              role="radiogroup"
              aria-labelledby="language-group-label"
            >
              <button
                type="button"
                role="radio"
                aria-checked={language === 'en'}
                className={`df-pref-btn cr-control${language === 'en' ? ' df-pref-btn--active' : ''}`}
                onClick={() => setLanguage('en')}
              >
                <Globe size={15} aria-hidden="true" />
                <span>{t.settings.english}</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={language === 'fa'}
                className={`df-pref-btn cr-control${language === 'fa' ? ' df-pref-btn--active' : ''}`}
                onClick={() => setLanguage('fa')}
              >
                <Globe size={15} aria-hidden="true" />
                <span>{t.settings.persian}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="df-card cr-surface" aria-labelledby="settings-heading">
        <div className="df-card-header">
          <div>
            <h2 id="settings-heading" className="df-card-title">
              {t.settings.profileHeading}
            </h2>
            <p className="df-card-subtitle">{t.settings.profileSubtitle}</p>
          </div>
        </div>

        {user && (user.id || user.name || user.username || user.email) ? (
          <dl className="df-settings-grid">
            {user.id && (
              <div className="df-settings-item cr-surface-recessed">
                <dt>{t.settings.userId}</dt>
                <dd>
                  <bdi dir="ltr">{user.id}</bdi>
                </dd>
              </div>
            )}
            {user.name && (
              <div className="df-settings-item cr-surface-recessed">
                <dt>{t.settings.fullName}</dt>
                <dd>
                  <bdi>{user.name}</bdi>
                </dd>
              </div>
            )}
            {user.username && (
              <div className="df-settings-item cr-surface-recessed">
                <dt>{t.settings.username}</dt>
                <dd>
                  <bdi dir="ltr">@{user.username}</bdi>
                </dd>
              </div>
            )}
            {user.email && (
              <div className="df-settings-item cr-surface-recessed">
                <dt>{t.settings.emailAddress}</dt>
                <dd>
                  <bdi dir="ltr">{user.email}</bdi>
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <div className="df-empty-state">
            <p>{t.settings.noProfile}</p>
          </div>
        )}
      </section>
    </div>
  );
});
