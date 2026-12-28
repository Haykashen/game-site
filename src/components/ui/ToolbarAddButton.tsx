import type { MouseEventHandler, ReactNode } from 'react';
import { useInHeaderToolbar } from '../../context/HeaderToolbarContext';
import { Button } from './Button';

/** Shared branded text action in both the shell and standalone toolbars. */
export function ToolbarAddButton({ label, icon, onClick, disabled = false }: {
  label: string; icon: ReactNode; onClick: MouseEventHandler<HTMLButtonElement>; disabled?: boolean;
}) {
  const inHeader = useInHeaderToolbar();
  return <Button className="btn-primary" variant="brand" size="md" title={label} aria-label={label}
    disabled={disabled} onClick={onClick}>{icon}{inHeader ? 'Добавить' : label}</Button>;
}
