import { useMemo } from 'react';
import { Layers } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { CategoryTitleModal } from './CategoryTitleModal';

export interface CreateCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (title: string) => Promise<void>;
}

const CREATE_CATEGORY_ICON = <Layers size={16} />;

/**
 * Minimal Crystal modal dialog for creating a workspace category with a single Title field.
 */
export function CreateCategoryModal({
  isOpen,
  onClose,
  onSubmit,
}: CreateCategoryModalProps) {
  const { t } = usePreferences();

  const errorMessages = useMemo(
    () => ({
      serverError: t.states.errorServer,
      networkError: t.categoryModal.networkError,
      fallbackError: t.categoryModal.errorFallback,
    }),
    [t.categoryModal.errorFallback, t.categoryModal.networkError, t.states.errorServer]
  );

  if (!isOpen) {
    return null;
  }

  return (
    <CategoryTitleModal
      dialogTitle={t.categoryModal.title}
      closeLabel={t.categoryModal.closeLabel}
      fieldLabel={t.categoryModal.fieldLabel}
      placeholder={t.categoryModal.placeholder}
      cancelLabel={t.categoryModal.cancel}
      submitLabel={t.categoryModal.submit}
      submittingLabel={t.categoryModal.submitting}
      icon={CREATE_CATEGORY_ICON}
      errorMessages={errorMessages}
      fallbackFocusSelector=".df-create-trigger"
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}
