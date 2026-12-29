import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useAnimatedPresence } from '../../hooks/useAnimatedPresence';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { cx } from '../../lib/cx';
import { createPortal } from 'react-dom';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  labelledBy: string;
  /** Change this to move focus back to the dialog after its content is swapped. */
  focusKey?: string;
  children: ReactNode;
  contentClassName?: string;
}

/**
 * Side-drawer modal plumbing: enter/exit animation, backdrop, Escape key,
 * body scroll lock and focus restoration. Visuals stay in styles.css.
 */
export function ModalShell({
  isOpen,
  onClose,
  labelledBy,
  focusKey,
  children,
  contentClassName,
}: ModalShellProps) {
  const { isMounted, isActive } = useAnimatedPresence(isOpen);
  const dialogRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(isOpen);
  useEscapeKey(onClose, isOpen);

  useEffect(() => {
    if (!isOpen || !isMounted) return;

    const previouslyFocused = document.activeElement;
    dialogRef.current?.focus({preventScroll:true});

    return () => {
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus({preventScroll:true});
      }
    };
  }, [isOpen, isMounted]);

  // Content can swap inside an open drawer (compose form → entity card). The
  // previous focus target disappears with the old content, so return focus to
  // the dialog to keep the Tab trap working.
  useEffect(() => {
    if (!isOpen || !isMounted) return;
    dialogRef.current?.focus({preventScroll:true});
  }, [isOpen, isMounted, focusKey]);

  // Keep keyboard focus inside the drawer while it is open.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !isMounted || !dialog) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || document.querySelector('dialog[open]')) return;

      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter(element => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    dialog.addEventListener('keydown', onKeyDown);
    return () => dialog.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isMounted]);

  if (!isMounted) return null;

  return createPortal(
    <div className={cx('modal-fixed', isActive && 'active')} style={{ display: 'block' }}>
      <div className="modal-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        className={cx('modal-content', contentClassName)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        ref={dialogRef}
      >
        {children}
      </div>
    </div>, document.body
  );
}
