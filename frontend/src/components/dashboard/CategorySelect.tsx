import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { MockProjectCategory } from '../../data/projectMockData';

export interface CategorySelectProps {
  id: string;
  labelId: string;
  options: readonly MockProjectCategory[];
  value: string;
  onChange: (categoryId: string) => void;
  placeholder: string;
  emptyLabel: string;
  required?: boolean;
}

/**
 * Accessible Minimal Crystal single-select dropdown for choosing a project category.
 */
export function CategorySelect({
  id,
  labelId,
  options,
  value,
  onChange,
  placeholder,
  emptyLabel,
  required = false,
}: CategorySelectProps) {
  const listboxId = useId();
  const valueId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [isOpen, setIsOpen] = useState(false);

  const selectedOption = options.find((option) => option.id === value) ?? null;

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

  const handleToggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const handleTriggerKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
          requestAnimationFrame(() => {
            const selectedIndex = options.findIndex((option) => option.id === value);
            if (selectedIndex >= 0) {
              focusOption(selectedIndex);
            } else {
              focusOption(event.key === 'ArrowUp' ? options.length - 1 : 0);
            }
          });
        } else {
          focusOption(event.key === 'ArrowUp' ? options.length - 1 : 0);
        }
      }
    },
    [focusOption, isOpen, options, value]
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

  const handleSelectOption = useCallback(
    (categoryId: string) => {
      onChange(categoryId);
      closeMenu(true);
    },
    [closeMenu, onChange]
  );

  return (
    <div ref={containerRef} className="df-select-control">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`df-modal-input cr-input df-select-trigger${
          isOpen ? ' df-select-trigger--open' : ''
        }`}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-required={required || undefined}
        aria-labelledby={`${labelId} ${valueId}`}
      >
        <span
          id={valueId}
          className={`df-select-value${
            !selectedOption ? ' df-select-value--placeholder' : ''
          }`}
        >
          <bdi>{selectedOption ? selectedOption.title : placeholder}</bdi>
        </span>
        <ChevronDown
          size={16}
          className={`df-select-chevron${isOpen ? ' df-select-chevron--open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          className="df-select-menu cr-surface-elevated"
          onKeyDown={handleListKeyDown}
        >
          {options.length > 0 ? (
            options.map((option, index) => {
              const isSelected = option.id === value;
              return (
                <button
                  key={option.id}
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`df-select-option${
                    isSelected ? ' df-select-option--selected' : ''
                  }`}
                  onClick={() => handleSelectOption(option.id)}
                >
                  <span className="df-select-option-label">
                    <bdi>{option.title}</bdi>
                  </span>
                  {isSelected && (
                    <Check
                      size={14}
                      className="df-select-option-check"
                      aria-hidden="true"
                    />
                  )}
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
