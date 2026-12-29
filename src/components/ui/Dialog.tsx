import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { ErrorMessage } from './Feedback';

/** Native modal semantics, focus trap and focus restoration shared by confirmations. */
export function Dialog({title, description, children, onCancel, busy = false, error}: {
  title: string; description: string; children: ReactNode; onCancel: () => void; busy?: boolean; error?: string | undefined;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useBodyScrollLock(true);
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog?.showModal();
    return () => {dialog?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll: true});};
  }, []);
  return createPortal(<dialog ref={ref} className="unsaved-dialog" aria-labelledby={id} aria-describedby={`${id}-description`} aria-busy={busy}
    onKeyDown={event => {if (event.key === 'Escape') event.stopPropagation();}}
    onCancel={event => {event.preventDefault(); if (!busy) onCancel();}}>
    <h2 id={id}>{title}</h2><p id={`${id}-description`}>{description}</p>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <div className="unsaved-dialog__actions">{children}</div>
  </dialog>, document.body);
}
