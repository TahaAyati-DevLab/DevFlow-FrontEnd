import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { FolderPlus, Lock, X } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import {
  MOCK_PROJECT_CATEGORIES,
  MOCK_PROJECT_MEMBERS,
  type MockProjectCategory,
  type MockProjectMember,
} from '../../data/projectMockData';
import { useModalDialog } from '../../hooks/useModalDialog';
import type { UserProfile } from '../../types/dashboard';
import { formatNumber } from '../../utils/formatLocale';
import { getInitials } from '../../utils/userDisplay';
import { CategorySelect } from './CategorySelect';
import { MemberMultiSelect } from './MemberMultiSelect';

export interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  creator?: UserProfile | null;
  categories?: readonly MockProjectCategory[];
  members?: readonly MockProjectMember[];
}

interface CreateProjectDialogProps {
  onClose: () => void;
  creator?: UserProfile | null;
  categories: readonly MockProjectCategory[];
  members: readonly MockProjectMember[];
}

function CreateProjectDialog({
  onClose,
  creator,
  categories,
  members,
}: CreateProjectDialogProps) {
  const { language, t } = usePreferences();

  const dialogTitleId = useId();
  const titleInputId = useId();
  const descriptionInputId = useId();
  const categoryLabelId = useId();
  const categoryButtonId = useId();
  const membersLabelId = useId();
  const membersButtonId = useId();
  const creatorLabelId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const isBusyRef = useRef(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  useModalDialog({
    dialogRef,
    initialFocusRef: titleInputRef,
    isBusyRef,
    onClose,
    fallbackFocusSelector: '.df-create-trigger',
  });

  const creatorDisplay = useMemo(() => {
    const resolvedName = creator
      ? creator.name?.trim() || creator.username?.trim() || creator.email?.trim() || ''
      : '';
    const displayName = resolvedName || t.projectModal.creatorFallback;
    const initials = resolvedName ? getInitials(resolvedName) : 'DF';
    const secondaryLabel = creator?.username?.trim()
      ? `@${creator.username.trim()}`
      : creator?.name?.trim() && creator?.email?.trim()
        ? creator.email.trim()
        : undefined;

    return {
      displayName,
      initials,
      secondaryLabel,
    };
  }, [creator, t.projectModal.creatorFallback]);

  const handleTitleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value);
  }, []);

  const handleDescriptionChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      setDescription(event.target.value);
    },
    []
  );

  const handleSubmit = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  }, []);

  const isSubmitDisabled =
    title.trim().length === 0 || selectedCategoryId.length === 0;

  return (
    <div
      className="df-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="df-modal cr-surface-elevated df-modal--project"
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
      >
        <div className="df-modal-header">
          <div className="df-modal-title-wrap">
            <span className="df-modal-icon-badge cr-facet-badge" aria-hidden="true">
              <FolderPlus size={16} />
            </span>
            <h2 id={dialogTitleId} className="df-modal-title">
              {t.projectModal.title}
            </h2>
          </div>

          <button
            type="button"
            className="df-modal-close"
            onClick={onClose}
            aria-label={t.projectModal.closeLabel}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <form className="df-modal-form" onSubmit={handleSubmit} noValidate>
          <div className="df-modal-field">
            <div className="df-project-field-header">
              <label htmlFor={titleInputId} className="df-modal-label">
                {t.projectModal.titleLabel}
                <span className="df-field-required-mark" aria-hidden="true">
                  {' '}
                  *
                </span>
              </label>
              <span className="df-field-meta-tag df-field-meta-tag--required">
                {t.projectModal.requiredLabel}
              </span>
            </div>
            <input
              ref={titleInputRef}
              id={titleInputId}
              name="title"
              type="text"
              className="df-modal-input cr-input"
              value={title}
              onChange={handleTitleChange}
              placeholder={t.projectModal.titlePlaceholder}
              required
              aria-required="true"
              autoComplete="off"
            />
          </div>

          <div className="df-modal-field">
            <div className="df-project-field-header">
              <label htmlFor={descriptionInputId} className="df-modal-label">
                {t.projectModal.descriptionLabel}
              </label>
              <span className="df-field-meta-tag">
                {t.projectModal.optionalLabel}
              </span>
            </div>
            <textarea
              id={descriptionInputId}
              name="description"
              rows={3}
              className="df-modal-input cr-input df-modal-textarea"
              value={description}
              onChange={handleDescriptionChange}
              placeholder={t.projectModal.descriptionPlaceholder}
            />
          </div>

          <div className="df-modal-field">
            <div className="df-project-field-header">
              <label
                id={categoryLabelId}
                htmlFor={categoryButtonId}
                className="df-modal-label"
              >
                {t.projectModal.categoryLabel}
                <span className="df-field-required-mark" aria-hidden="true">
                  {' '}
                  *
                </span>
              </label>
              <span className="df-field-meta-tag df-field-meta-tag--required">
                {t.projectModal.requiredLabel}
              </span>
            </div>
            <CategorySelect
              id={categoryButtonId}
              labelId={categoryLabelId}
              options={categories}
              value={selectedCategoryId}
              onChange={setSelectedCategoryId}
              placeholder={t.projectModal.categoryPlaceholder}
              emptyLabel={t.projectModal.categoryEmpty}
              required
            />
          </div>

          <div className="df-modal-field">
            <div className="df-project-field-header">
              <label
                id={membersLabelId}
                htmlFor={membersButtonId}
                className="df-modal-label"
              >
                {t.projectModal.membersLabel}
              </label>
              <div className="df-project-field-meta">
                {selectedMemberIds.length > 0 && (
                  <span className="df-section-count-pill">
                    {formatNumber(selectedMemberIds.length, language)}
                  </span>
                )}
                <span className="df-field-meta-tag">
                  {t.projectModal.optionalLabel}
                </span>
              </div>
            </div>
            <MemberMultiSelect
              id={membersButtonId}
              labelId={membersLabelId}
              options={members}
              selectedIds={selectedMemberIds}
              onChange={setSelectedMemberIds}
              placeholder={t.projectModal.membersPlaceholder}
              selectedListLabel={t.projectModal.membersSelectedLabel}
              removePrefix={t.projectModal.membersRemovePrefix}
              emptyLabel={t.projectModal.membersEmpty}
            />
          </div>

          <div className="df-modal-field">
            <div className="df-project-field-header">
              <span id={creatorLabelId} className="df-modal-label">
                {t.projectModal.creatorLabel}
              </span>
              <span className="df-field-meta-tag df-field-meta-tag--readonly">
                <Lock size={11} aria-hidden="true" />
                <span>{t.projectModal.creatorReadOnly}</span>
              </span>
            </div>

            <div
              className="df-creator-readonly cr-surface-recessed"
              role="group"
              aria-labelledby={creatorLabelId}
            >
              <span className="df-creator-avatar" aria-hidden="true" dir="ltr">
                {creatorDisplay.initials}
              </span>
              <div className="df-creator-info">
                <span className="df-creator-name">
                  <bdi>{creatorDisplay.displayName}</bdi>
                </span>
                {creatorDisplay.secondaryLabel && (
                  <span className="df-creator-handle">
                    <bdi dir="ltr">{creatorDisplay.secondaryLabel}</bdi>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="df-modal-actions">
            <button
              type="button"
              className="df-modal-cancel cr-control"
              onClick={onClose}
            >
              {t.projectModal.cancel}
            </button>
            <button
              type="submit"
              className="df-modal-submit cr-btn-primary"
              disabled={isSubmitDisabled}
            >
              <span>{t.projectModal.submit}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Initial Minimal Crystal UI dialog structure for creating a project with mock categories and members.
 */
export function CreateProjectModal({
  isOpen,
  onClose,
  creator,
  categories = MOCK_PROJECT_CATEGORIES,
  members = MOCK_PROJECT_MEMBERS,
}: CreateProjectModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <CreateProjectDialog
      onClose={onClose}
      creator={creator}
      categories={categories}
      members={members}
    />
  );
}
