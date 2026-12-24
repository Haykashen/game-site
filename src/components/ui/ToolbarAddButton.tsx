import type { MouseEventHandler, ReactNode } from 'react';
import { useHeaderToolbar } from '../../context/HeaderToolbarContext';
import { IconButton } from './IconButton';

/** Icon in the shell header, labelled action in standalone page toolbars. */
export function ToolbarAddButton({ label, icon, onClick, disabled = false }: {
  label: string; icon: ReactNode; onClick: MouseEventHandler<HTMLButtonElement>; disabled?: boolean;
}) {
  const header = useHeaderToolbar();
  return header?.target
    ? <IconButton label={label} size="lg" variant="brand" disabled={disabled} onClick={onClick}>{icon}</IconButton>
    : <button type="button" className="btn-primary" disabled={disabled} onClick={onClick}>{icon}{label}</button>;
}
