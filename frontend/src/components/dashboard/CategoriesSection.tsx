import { memo, useCallback, type MouseEvent } from 'react';
import {
  AlertCircle,
  FolderKanban,
  Layers,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { getCategoryIdentifier } from '../../services/categoryService';
import type { CategoryItem } from '../../types/dashboard';
import { formatNumber } from '../../utils/formatLocale';

export interface CategoriesSectionProps {
  categories: CategoryItem[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onRequestDelete?: (category: CategoryItem) => void;
  deletingCategoryId?: string | null;
  emptyMessage?: string;
  emptyHint?: string;
  onViewAll?: () => void;
  layout?: 'overview' | 'full';
}

function resolveCategoryTitle(category: CategoryItem, fallback: string): string {
  const candidate = category as CategoryItem & { name?: unknown };
  if (typeof category.title === 'string' && category.title.trim()) {
    return category.title.trim();
  }
  if (typeof candidate.name === 'string' && candidate.name.trim()) {
    return candidate.name.trim();
  }
  return fallback;
}

/**
 * Dedicated Liquid Glass category section displaying backend categories and project-association slots.
 */
export const CategoriesSection = memo(function CategoriesSection({
  categories,
  isLoading = false,
  errorMessage = null,
  onRetry,
  onRequestDelete,
  deletingCategoryId = null,
  emptyMessage,
  emptyHint,
  onViewAll,
  layout = 'overview',
}: CategoriesSectionProps) {
  const { language, t } = usePreferences();

  const handleDeleteClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (!onRequestDelete || deletingCategoryId) return;
      const indexAttr = event.currentTarget.dataset.categoryIndex;
      if (indexAttr === undefined) return;
      const index = Number(indexAttr);
      const selected = categories[index];
      if (!selected) return;
      onRequestDelete(selected);
    },
    [categories, deletingCategoryId, onRequestDelete]
  );

  const headingId = layout === 'full' ? 'all-categories-heading' : 'categories-heading';
  const headingText = layout === 'full' ? t.categories.allHeading : t.categories.heading;
  const resolvedEmptyMessage = emptyMessage ?? t.categories.emptyTitle;
  const resolvedEmptyHint = emptyHint ?? t.categories.emptyHint;
  const formattedCount = formatNumber(categories.length, language);
  const countUnit =
    categories.length === 1 ? t.categories.countSingular : t.categories.countPlural;
  const showLoadedSummary = !isLoading && !errorMessage;

  return (
    <section className="df-categories-section" aria-labelledby={headingId}>
      <div className="df-section-header">
        <div className="df-section-title-group">
          <h2 id={headingId} className="df-section-heading">
            {headingText}
          </h2>
          {showLoadedSummary && (
            <span
              className="df-section-count-pill"
              aria-label={`${formattedCount} ${countUnit}`}
            >
              {formattedCount}
            </span>
          )}
        </div>

        {onViewAll && showLoadedSummary && categories.length > 0 && (
          <button type="button" className="df-text-link-btn" onClick={onViewAll}>
            {t.categories.viewAll}
          </button>
        )}
      </div>

      {isLoading ? (
        <div
          className="df-card df-state-card df-state-card--categories"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <Loader2 size={22} className="df-state-spinner" aria-hidden="true" />
          <h3 className="df-state-title">{t.categories.loadingTitle}</h3>
          <p className="df-state-message">{t.categories.loadingMessage}</p>
        </div>
      ) : errorMessage ? (
        <div
          className="df-card df-state-card df-state-card--error df-state-card--categories"
          role="alert"
        >
          <span className="df-state-icon df-state-icon--error" aria-hidden="true">
            <AlertCircle size={20} />
          </span>
          <h3 className="df-state-title">{t.categories.errorTitle}</h3>
          <p className="df-state-message">{errorMessage}</p>
          {onRetry && (
            <div className="df-state-actions">
              <button
                type="button"
                className="df-state-btn df-state-btn--primary"
                onClick={onRetry}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>{t.states.retry}</span>
              </button>
            </div>
          )}
        </div>
      ) : categories.length > 0 ? (
        <div
          className={`df-categories-grid${
            layout === 'full' ? ' df-categories-grid--full' : ''
          }`}
        >
          {categories.map((category, index) => {
            const actualId = getCategoryIdentifier(category);
            const id = actualId ?? `category-${index}`;
            const title = resolveCategoryTitle(category, t.categories.untitled);
            const isThisDeleting = Boolean(actualId && deletingCategoryId === actualId);
            const isDeleteDisabled = Boolean(deletingCategoryId) || !actualId;

            return (
              <article key={id} className="df-category-card">
                <div className="df-category-card-top">
                  <span className="df-category-icon" aria-hidden="true">
                    <Layers size={16} />
                  </span>
                  <div className="df-category-card-actions">
                    <span className="df-category-badge">{t.categories.badge}</span>
                    {onRequestDelete && (
                      <button
                        type="button"
                        className="df-category-delete-btn"
                        data-category-index={index}
                        onClick={handleDeleteClick}
                        disabled={isDeleteDisabled}
                        aria-label={`${t.categories.deleteAction}: ${title}`}
                        aria-busy={isThisDeleting}
                        title={t.categories.deleteAction}
                      >
                        {isThisDeleting ? (
                          <Loader2
                            size={14}
                            className="df-state-spinner"
                            aria-hidden="true"
                          />
                        ) : (
                          <Trash2 size={14} aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="df-category-title">
                  <bdi>{title}</bdi>
                </h3>

                <div
                  className="df-category-association"
                  data-project-association-slot="ready"
                >
                  <FolderKanban
                    size={14}
                    className="df-category-association-icon"
                    aria-hidden="true"
                  />
                  <span className="df-category-association-label">
                    {t.categories.associationReady}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="df-empty-state df-empty-state--categories">
          <span className="df-empty-state-icon" aria-hidden="true">
            <Layers size={20} />
          </span>
          <p className="df-empty-state-title">{resolvedEmptyMessage}</p>
          {resolvedEmptyHint && (
            <p className="df-empty-state-hint">{resolvedEmptyHint}</p>
          )}
        </div>
      )}
    </section>
  );
});
