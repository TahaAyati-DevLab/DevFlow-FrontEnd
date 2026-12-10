import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface UseModalDialogOptions {
  dialogRef: RefObject<HTMLDivElement | null>;
  initialFocusRef: RefObject<HTMLElement | null>;
  isBusyRef: RefObject<boolean>;
  onClose: () => void;
  fallbackFocusSelector?: string;
}

/**
 * Manages modal accessibility behavior: body scroll lock, initial focus,
 * Tab focus trapping, Escape dismissal when idle, and focus restoration on unmount.
 */
export function useModalDialog({
  dialogRef,
  initialFocusRef,
  isBusyRef,
  onClose,
  fallbackFocusSelector,
}: UseModalDialogOptions): void {
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const fallbackSelectorRef = useRef(fallbackFocusSelector);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    fallbackSelectorRef.current = fallbackFocusSelector;
  }, [fallbackFocusSelector]);

  useEffect(() => {
    previousActiveRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = requestAnimationFrame(() => {
      initialFocusRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isBusyRef.current) return;
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;

      const previous = previousActiveRef.current;
      if (previous && previous.isConnected && previous !== document.body) {
        previous.focus();
      } else if (fallbackSelectorRef.current) {
        document.querySelector<HTMLElement>(fallbackSelectorRef.current)?.focus();
      }
    };
  }, [dialogRef, initialFocusRef, isBusyRef]);
}
