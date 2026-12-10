import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { FolderPlus, Layers, ListPlus, Plus } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';

export interface CreateMenuProps {
  onNewProject?: () => void;
  onNewCategory?: () => void;
  onNewTask?: () => void;
}

const CLOSE_ANIMATION_MS = 150;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * GitHub-inspired creation dropdown triggered exclusively by an icon-only Plus button.
 */
export const CreateMenu = memo(function CreateMenu({
  onNewProject,
  onNewCategory,
  onNewTask,
}: CreateMenuProps) {
  const { t } = usePreferences();
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [offsetX, setOffsetX] = useState(0);

  const clearPendingClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openMenu = useCallback(() => {
    clearPendingClose();
    setIsOpen(true);
    setIsRendered(true);
    setOffsetX(0);

    if (prefersReducedMotion()) {
      setIsVisible(true);
      return;
    }

    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, [clearPendingClose]);

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      clearPendingClose();
      setIsOpen(false);
      setIsVisible(false);

      if (restoreFocus) {
        triggerRef.current?.focus();
      }

      if (prefersReducedMotion()) {
        setIsRendered(false);
        return;
      }

      closeTimerRef.current = setTimeout(() => {
        setIsRendered(false);
        closeTimerRef.current = null;
      }, CLOSE_ANIMATION_MS);
    },
    [clearPendingClose]
  );

  const handleToggle = useCallback(() => {
    if (isOpen) {
      closeMenu(false);
    } else {
      openMenu();
    }
  }, [closeMenu, isOpen, openMenu]);

  useEffect(() => {
    return () => {
      clearPendingClose();
    };
  }, [clearPendingClose]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsidePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!containerRef.current?.contains(target)) {
        closeMenu(false);
      }
    };

    const handleDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener('mousedown', handleOutsidePointerDown);
    document.addEventListener('touchstart', handleOutsidePointerDown, { passive: true });
    document.addEventListener('keydown', handleDocumentKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsidePointerDown);
      document.removeEventListener('touchstart', handleOutsidePointerDown);
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [closeMenu, isOpen]);

  useLayoutEffect(() => {
    if (!isRendered || !isOpen) return;

    const updatePosition = () => {
      const menuEl = menuRef.current;
      if (!menuEl) return;

      const padding = 12;
      const rect = menuEl.getBoundingClientRect();
      let deltaX = 0;

      if (rect.left < padding) {
        deltaX = padding - rect.left;
      } else if (rect.right > window.innerWidth - padding) {
        deltaX = window.innerWidth - padding - rect.right;
      }

      if (deltaX !== 0) {
        setOffsetX((prev) => prev + deltaX);
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, isRendered]);

  const focusItem = useCallback((index: number) => {
    const items = itemRefs.current.filter(
      (item): item is HTMLButtonElement => item !== null
    );
    if (items.length === 0) return;
    const targetIndex = (index + items.length) % items.length;
    items[targetIndex]?.focus();
  }, []);

  const handleMenuKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const items = itemRefs.current.filter(
        (item): item is HTMLButtonElement => item !== null
      );
      if (items.length === 0) return;

      const activeIndex = items.indexOf(document.activeElement as HTMLButtonElement);

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        focusItem(activeIndex === -1 ? 0 : activeIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        focusItem(activeIndex <= 0 ? items.length - 1 : activeIndex - 1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        focusItem(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        focusItem(items.length - 1);
      } else if (event.key === 'Tab') {
        closeMenu(false);
      }
    },
    [closeMenu, focusItem]
  );

  const handleSelectNewProject = useCallback(() => {
    closeMenu(false);
    onNewProject?.();
  }, [closeMenu, onNewProject]);

  const handleSelectNewCategory = useCallback(() => {
    closeMenu(false);
    onNewCategory?.();
  }, [closeMenu, onNewCategory]);

  const handleSelectNewTask = useCallback(() => {
    closeMenu(false);
    onNewTask?.();
  }, [closeMenu, onNewTask]);

  return (
    <div ref={containerRef} className="df-create-menu">
      <button
        ref={triggerRef}
        type="button"
        className={`df-create-trigger cr-control${isOpen ? ' df-create-trigger--open' : ''}`}
        onClick={handleToggle}
        aria-label={t.navbar.createTooltip}
        title={t.navbar.createTooltip}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isRendered ? menuId : undefined}
      >
        <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>

      {isRendered && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={t.navbar.createOptionsLabel}
          className={`df-create-dropdown cr-surface-elevated${isVisible ? ' df-create-dropdown--open' : ''}`}
          data-state={isVisible ? 'open' : 'closed'}
          style={
            offsetX !== 0
              ? ({ '--df-menu-shift-x': `${offsetX}px` } as CSSProperties)
              : undefined
          }
          onKeyDown={handleMenuKeyDown}
        >
          <button
            ref={(el) => {
              itemRefs.current[0] = el;
            }}
            type="button"
            role="menuitem"
            className="df-create-item"
            onClick={handleSelectNewProject}
          >
            <span className="df-create-item-icon cr-facet-badge" aria-hidden="true">
              <FolderPlus size={15} />
            </span>
            <span className="df-create-item-label">{t.navbar.newProject}</span>
          </button>

          <button
            ref={(el) => {
              itemRefs.current[1] = el;
            }}
            type="button"
            role="menuitem"
            className="df-create-item"
            onClick={handleSelectNewCategory}
          >
            <span className="df-create-item-icon cr-facet-badge" aria-hidden="true">
              <Layers size={15} />
            </span>
            <span className="df-create-item-label">{t.navbar.newCategory}</span>
          </button>

          <button
            ref={(el) => {
              itemRefs.current[2] = el;
            }}
            type="button"
            role="menuitem"
            className="df-create-item"
            onClick={handleSelectNewTask}
          >
            <span className="df-create-item-icon cr-facet-badge" aria-hidden="true">
              <ListPlus size={15} />
            </span>
            <span className="df-create-item-label">{t.navbar.newTask}</span>
          </button>
        </div>
      )}
    </div>
  );
});
