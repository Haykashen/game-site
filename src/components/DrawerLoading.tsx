import { useId } from 'react';
import { X } from 'lucide-react';
import { ModalShell } from './ui/ModalShell';
import { IconButton } from './ui/IconButton';
import { LoadingState } from './LoadingState';

/** Local Suspense fallback keeps the list mounted while a drawer module loads. */
export function DrawerLoading({title, onClose}: {title: string; onClose: () => void}) {
  const id = useId();
  return <ModalShell isOpen onClose={onClose} labelledBy={id}>
    <div className="modal-header"><h2 id={id}>{title}</h2><IconButton label="Закрыть" onClick={onClose}><X size={18}/></IconButton></div>
    <LoadingState message="Открываем карточку…" />
  </ModalShell>;
}
