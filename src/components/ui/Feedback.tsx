import type { ReactNode } from 'react';
import { AlertCircle, SearchX } from 'lucide-react';
import { Button } from './Button';
import { cx } from '../../lib/cx';

export function ErrorMessage({children, onRetry, className, id}: {children: ReactNode; onRetry?: (() => void) | undefined; className?: string; id?: string}) {
  return <div id={id} className={cx('ui-error', className)} role="alert">
    <AlertCircle size={18} aria-hidden="true" /><div>{children}</div>
    {onRetry && <Button size="sm" onClick={onRetry}>Повторить</Button>}
  </div>;
}

export function EmptyState({title, description, action, icon = <SearchX size={28} aria-hidden="true" />}:
  {title: string; description?: string; action?: ReactNode; icon?: ReactNode}) {
  return <div className="ui-empty"><span className="ui-empty__icon">{icon}</span><h2>{title}</h2>
    {description && <p>{description}</p>}{action && <div className="ui-empty__actions">{action}</div>}
  </div>;
}
