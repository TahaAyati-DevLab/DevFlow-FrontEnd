import { useCallback, useMemo } from 'react';
import { Pencil } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import {
  getCategoryIdentifier,
  getCategoryTitle,
} from '../../services/categoryService';
import type { CategoryItem } from '../../types/dashboard';
import { CategoryTitleModal } from './CategoryTitleModal';

export interface EditCategoryModalProps {
  category: CategoryItem | null;
  onClose: () => void;
  onSubmit: (category: CategoryItem, title: string) => Promise<void>;
}

const EDIT_CATEGORY_ICON = <Pencil size={16} />;

/**
 * Minimal Crystal modal dialog for editing an existing category's Title.
 */
export function EditCategoryModal({
  category,
  onClose,
  onSubmit,
}: EditCategoryModalProps) {
  const { t } = usePreferences();

  const errorMessages = useMemo(
    () => ({
      serverError: t.states.errorServer,
      networkError: t.editCategoryModal.networkError,
      fallbackError: t.editCategoryModal.errorFallback,
      notFoundError: t.editCategoryModal.notFoundError,
      conflictError: t.editCategoryModal.conflictError,
    }),
    [
      t.editCategoryModal.conflictError,
      t.editCategoryModal.errorFallback,
      t.editCategoryModal.networkError,
      t.editCategoryModal.notFoundError,
      t.states.errorServer,
    ]
  );

  const handleSubmit = useCallback(
    (title: string) => {
      if (!category) {
        return Promise.reject(new Error(t.editCategoryModal.errorFallback));
      }
      return onSubmit(category, title);
    },
    [category, onSubmit, t.editCategoryModal.errorFallback]
  );

  if (!category) {
    return null;
  }

  const initialTitle = getCategoryTitle(category);
  const categoryKey = `${getCategoryIdentifier(category) ?? 'cat'}:${initialTitle}`;

  return (
    <CategoryTitleModal
      key={categoryKey}
      initialTitle={initialTitle}
      dialogTitle={t.editCategoryModal.title}
      closeLabel={t.editCategoryModal.closeLabel}
      fieldLabel={t.editCategoryModal.fieldLabel}
      placeholder={t.editCategoryModal.placeholder}
      cancelLabel={t.editCategoryModal.cancel}
      submitLabel={t.editCategoryModal.submit}
      submittingLabel={t.editCategoryModal.submitting}
      icon={EDIT_CATEGORY_ICON}
      errorMessages={errorMessages}
      fallbackFocusSelector=".df-category-edit-btn"
      onClose={onClose}
      onSubmit={handleSubmit}
    />
  );
}
