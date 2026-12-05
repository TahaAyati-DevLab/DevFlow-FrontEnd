import { memo } from 'react';
import { FolderKanban, Layers } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import type { CategoryItem } from '../../types/dashboard';
import { formatNumber } from '../../utils/formatLocale';

export interface CategoriesSectionProps {
  categories: CategoryItem[];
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

function resolveCategoryId(category: CategoryItem, index: number): string {
  const candidate = category as CategoryItem & { _id?: unknown };
  if (typeof category.id === 'string' && category.id.trim()) {
    return category.id;
  }
  if (typeof candidate._id === 'string' && candidate._id.trim()) {
    return candidate._id;
  }
  return `category-${index}`;
}

/**
 * Dedicated Liquid Glass category section displaying backend categories and project-association slots.
 */
export const CategoriesSection = memo(function CategoriesSection({
  categories,
  emptyMessage,
  emptyHint,
  onViewAll,
  layout = 'overview',
}: CategoriesSectionProps) {
  const { language, t } = usePreferences();

  const headingId = layout === 'full' ? 'all-categories-heading' : 'categories-heading';
  const headingText = layout === 'full' ? t.categories.allHeading : t.categories.heading;
  const resolvedEmptyMessage = emptyMessage ?? t.categories.emptyTitle;
  const resolvedEmptyHint = emptyHint ?? t.categories.emptyHint;
  const formattedCount = formatNumber(categories.length, language);
  const countUnit =
    categories.length === 1 ? t.categories.countSingular : t.categories.countPlural;

  return (
    <section className="df-categories-section" aria-labelledby={headingId}>
      <div className="df-section-header">
        <div className="df-section-title-group">
          <h2 id={headingId} className="df-section-heading">
            {headingText}
          </h2>
          <span
            className="df-section-count-pill"
            aria-label={`${formattedCount} ${countUnit}`}
          >
            {formattedCount}
          </span>
        </div>

        {onViewAll && categories.length > 0 && (
          <button type="button" className="df-text-link-btn" onClick={onViewAll}>
            {t.categories.viewAll}
          </button>
        )}
      </div>

      {categories.length > 0 ? (
        <div
          className={`df-categories-grid${
            layout === 'full' ? ' df-categories-grid--full' : ''
          }`}
        >
          {categories.map((category, index) => {
            const id = resolveCategoryId(category, index);
            const title = resolveCategoryTitle(category, t.categories.untitled);

            return (
              <article key={id} className="df-category-card">
                <div className="df-category-card-top">
                  <span className="df-category-icon" aria-hidden="true">
                    <Layers size={16} />
                  </span>
                  <span className="df-category-badge">{t.categories.badge}</span>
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
