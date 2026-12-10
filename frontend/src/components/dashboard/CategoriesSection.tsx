import { memo, useCallback } from 'react';
import {
  AlertCircle,
  FolderKanban,
  Layers,
  Loader2,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import {
  getCategoryIdentifier,
  getCategoryTitle,
} from '../../services/categoryService';
import type { CategoryItem } from '../../types/dashboard';
import { formatNumber } from '../../utils/formatLocale';
import { CrystalEmptyIllustration } from '../common/CrystalGeometry';

export interface CategoriesSectionProps {
  categories: CategoryItem[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onRequestEdit?: (category: CategoryItem) => void;
  onRequestDelete?: (category: CategoryItem) => void;
  editingCategoryId?: string | null;
  deletingCategoryId?: string | null;
  emptyMessage?: string;
  emptyHint?: string;
  onViewAll?: () => void;
  layout?: 'overview' | 'full';
}

interface CategoryCardProps {
  category: CategoryItem;
  badgeLabel: string;
  untitledLabel: string;
  associationLabel: string;
  editLabel: string;
  deleteLabel: string;
  onRequestEdit?: (category: CategoryItem) => void;
  onRequestDelete?: (category: CategoryItem) => void;
  isEditing: boolean;
  isDeleting: boolean;
  isActionLocked: boolean;
}

const CategoryCard = memo(function CategoryCard({
  category,
  badgeLabel,
  untitledLabel,
  associationLabel,
  editLabel,
  deleteLabel,
  onRequestEdit,
  onRequestDelete,
  isEditing,
  isDeleting,
  isActionLocked,
}: CategoryCardProps) {
  const actualId = getCategoryIdentifier(category);
  const title = getCategoryTitle(category, untitledLabel);
  const isDisabled = isActionLocked || !actualId;

  const handleEditClick = useCallback(() => {
    if (!onRequestEdit || isDisabled) return;
    onRequestEdit(category);
  }, [category, isDisabled, onRequestEdit]);

  const handleDeleteClick = useCallback(() => {
    if (!onRequestDelete || isDisabled) return;
    onRequestDelete(category);
  }, [category, isDisabled, onRequestDelete]);

  return (
    <article className="df-category-card cr-surface cr-surface-interactive">
      <div className="df-category-card-top">
        <span className="df-category-icon cr-facet-badge" aria-hidden="true">
          <Layers size={15} />
        </span>
        <div className="df-category-card-actions">
          <span className="df-category-badge">{badgeLabel}</span>
          {onRequestEdit && (
            <button
              type="button"
              className="df-category-edit-btn cr-control"
              onClick={handleEditClick}
              disabled={isDisabled}
              aria-label={`${editLabel}: ${title}`}
              aria-busy={isEditing}
              title={editLabel}
            >
              {isEditing ? (
                <Loader2
                  size={14}
                  className="df-state-spinner"
                  aria-hidden="true"
                />
              ) : (
                <Pencil size={14} aria-hidden="true" />
              )}
            </button>
          )}
          {onRequestDelete && (
            <button
              type="button"
              className="df-category-delete-btn cr-control"
              onClick={handleDeleteClick}
              disabled={isDisabled}
              aria-label={`${deleteLabel}: ${title}`}
              aria-busy={isDeleting}
              title={deleteLabel}
            >
              {isDeleting ? (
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
          {associationLabel}
        </span>
      </div>
    </article>
  );
});

/**
 * Dedicated Minimal Crystal category section displaying backend categories and project-association slots.
 */
export const CategoriesSection = memo(function CategoriesSection({
  categories,
  isLoading = false,
  errorMessage = null,
  onRetry,
  onRequestEdit,
  onRequestDelete,
  editingCategoryId = null,
  deletingCategoryId = null,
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
  const showLoadedSummary = !isLoading && !errorMessage;
  const isActionLocked = Boolean(editingCategoryId || deletingCategoryId);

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
          className="df-card cr-surface df-state-card df-state-card--categories"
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
          className="df-card cr-surface df-state-card df-state-card--error df-state-card--categories"
          role="alert"
        >
          <span
            className="df-state-icon cr-facet-badge cr-facet-badge--danger df-state-icon--error"
            aria-hidden="true"
          >
            <AlertCircle size={20} />
          </span>
          <h3 className="df-state-title">{t.categories.errorTitle}</h3>
          <p className="df-state-message">{errorMessage}</p>
          {onRetry && (
            <div className="df-state-actions">
              <button
                type="button"
                className="df-state-btn df-state-btn--primary cr-btn-primary"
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
            const isThisEditing = Boolean(actualId && editingCategoryId === actualId);
            const isThisDeleting = Boolean(actualId && deletingCategoryId === actualId);

            return (
              <CategoryCard
                key={id}
                category={category}
                badgeLabel={t.categories.badge}
                untitledLabel={t.categories.untitled}
                associationLabel={t.categories.associationReady}
                editLabel={t.categories.editAction}
                deleteLabel={t.categories.deleteAction}
                onRequestEdit={onRequestEdit}
                onRequestDelete={onRequestDelete}
                isEditing={isThisEditing}
                isDeleting={isThisDeleting}
                isActionLocked={isActionLocked}
              />
            );
          })}
        </div>
      ) : (
        <div className="df-empty-state df-empty-state--categories">
          <span className="df-empty-state-icon" aria-hidden="true">
            <CrystalEmptyIllustration size={40} />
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
