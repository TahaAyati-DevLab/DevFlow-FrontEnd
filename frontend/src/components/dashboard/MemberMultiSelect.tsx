import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import type { MockProjectMember } from '../../data/projectMockData';
import { getInitials } from '../../utils/userDisplay';

export interface MemberMultiSelectProps {
  id: string;
  labelId: string;
  options: readonly MockProjectMember[];
  selectedIds: readonly string[];
  onChange: (nextIds: string[]) => void;
  placeholder: string;
  selectedListLabel: string;
  removePrefix: string;
  emptyLabel: string;
}

/**
 * Accessible Minimal Crystal multi-select member picker with removable chips and checkbox options.
 */
export function MemberMultiSelect({
  id,
  labelId,
  options,
  selectedIds,
  onChange,
  placeholder,
  selectedListLabel,
  removePrefix,
  emptyLabel,
}: MemberMultiSelectProps) {
  const listboxId = useId();
  const valueId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [isOpen, setIsOpen] = useState(false);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedMembers = useMemo(
    () => options.filter((member) => selectedIdSet.has(member.id)),
    [options, selectedIdSet]
  );

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const focusOption = useCallback((index: number) => {
    const items = optionRefs.current.filter(
      (item): item is HTMLButtonElement => item !== null
    );
    if (items.length === 0) return;
    const nextIndex = (index + items.length) % items.length;
    items[nextIndex]?.focus();
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsidePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!containerRef.current?.contains(target)) {
        closeMenu(false);
      }
    };

    const handleCaptureKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      }
    };

    document.addEventListener('mousedown', handleOutsidePointerDown);
    document.addEventListener('touchstart', handleOutsidePointerDown, { passive: true });
    document.addEventListener('keydown', handleCaptureKeyDown, true);

    return () => {
      document.removeEventListener('mousedown', handleOutsidePointerDown);
      document.removeEventListener('touchstart', handleOutsidePointerDown);
      document.removeEventListener('keydown', handleCaptureKeyDown, true);
    };
  }, [closeMenu, isOpen]);

  const handleToggleOpen = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const handleTriggerKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
          requestAnimationFrame(() => {
            focusOption(event.key === 'ArrowUp' ? options.length - 1 : 0);
          });
        } else {
          focusOption(event.key === 'ArrowUp' ? options.length - 1 : 0);
        }
      }
    },
    [focusOption, isOpen, options.length]
  );

  const handleListKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const items = optionRefs.current.filter(
        (item): item is HTMLButtonElement => item !== null
      );
      if (items.length === 0) return;

      const activeIndex = items.indexOf(document.activeElement as HTMLButtonElement);

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        focusOption(activeIndex === -1 ? 0 : activeIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        focusOption(activeIndex <= 0 ? items.length - 1 : activeIndex - 1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        focusOption(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        focusOption(items.length - 1);
      } else if (event.key === 'Tab') {
        closeMenu(false);
      }
    },
    [closeMenu, focusOption]
  );

  const handleToggleMember = useCallback(
    (memberId: string) => {
      if (selectedIdSet.has(memberId)) {
        onChange(selectedIds.filter((entry) => entry !== memberId));
      } else {
        onChange([...selectedIds, memberId]);
      }
    },
    [onChange, selectedIdSet, selectedIds]
  );

  const handleRemoveMember = useCallback(
    (memberId: string) => {
      onChange(selectedIds.filter((entry) => entry !== memberId));
    },
    [onChange, selectedIds]
  );

  return (
    <div ref={containerRef} className="df-member-select">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`df-modal-input cr-input df-select-trigger${
          isOpen ? ' df-select-trigger--open' : ''
        }`}
        onClick={handleToggleOpen}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
      >
        <span id={valueId} className="df-select-value df-select-value--placeholder">
          {placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`df-select-chevron${isOpen ? ' df-select-chevron--open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {selectedMembers.length > 0 && (
        <ul className="df-member-chips" aria-label={selectedListLabel}>
          {selectedMembers.map((member) => (
            <li key={member.id} className="df-member-chip cr-surface-recessed">
              <span className="df-member-chip-avatar" aria-hidden="true" dir="ltr">
                {getInitials(member.name)}
              </span>
              <span className="df-member-chip-name">
                <bdi>{member.name}</bdi>
              </span>
              <button
                type="button"
                className="df-member-chip-remove"
                onClick={() => handleRemoveMember(member.id)}
                aria-label={`${removePrefix} ${member.name}`}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={labelId}
          className="df-member-select-panel cr-surface-elevated"
          onKeyDown={handleListKeyDown}
        >
          {options.length > 0 ? (
            options.map((member, index) => {
              const isSelected = selectedIdSet.has(member.id);
              return (
                <button
                  key={member.id}
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`df-member-option${
                    isSelected ? ' df-member-option--selected' : ''
                  }`}
                  onClick={() => handleToggleMember(member.id)}
                >
                  <span
                    className={`df-task-checkbox df-member-option-check${
                      isSelected ? ' df-task-checkbox--checked' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </span>

                  <span
                    className="df-member-option-avatar cr-facet-badge"
                    aria-hidden="true"
                    dir="ltr"
                  >
                    {getInitials(member.name)}
                  </span>

                  <span className="df-member-option-info">
                    <span className="df-member-option-name">
                      <bdi>{member.name}</bdi>
                    </span>
                    <span className="df-member-option-meta">
                      <bdi>{member.role}</bdi> · <bdi dir="ltr">{member.handle}</bdi>
                    </span>
                  </span>
                </button>
              );
            })
          ) : (
            <div className="df-select-empty">{emptyLabel}</div>
          )}
        </div>
      )}
    </div>
  );
}
