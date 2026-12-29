import { cloneElement, isValidElement } from 'react';
import type { ReactNode } from 'react';
import { ErrorMessage } from './Feedback';

interface FormFieldProps {
  id: string;
  label: string;
  className?: string;
  children: ReactNode;
  hint?: string;
  error?: string;
}

/** Label + control pair used by the marketplace placement form. */
export function FormField({ id, label, className, children, hint, error }: FormFieldProps) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  const control = isValidElement<Record<string, unknown>>(children) && describedBy
    ? cloneElement(children, {'aria-describedby': [children.props['aria-describedby'], describedBy].filter(Boolean).join(' '), ...(error ? {'aria-invalid': true} : {})}) : children;
  return (
    <div className={className}>
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      {control}
      {hint && <p id={`${id}-hint`} className="panel-hint">{hint}</p>}
      {error && <ErrorMessage id={`${id}-error`}>{error}</ErrorMessage>}
    </div>
  );
}
