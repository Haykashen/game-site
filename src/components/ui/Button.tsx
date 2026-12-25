import type { ButtonHTMLAttributes } from 'react';
import { cx } from '../../lib/cx';

export type ButtonVariant = 'default' | 'ghost' | 'brand' | 'danger' | 'photo' | 'photo-danger';
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
}

/** Labelled action; shares appearance and interaction states with IconButton. */
export function Button({ variant = 'default', size = 'md', type = 'button', className, ...props }: ButtonProps) {
  return <button {...props} type={type} data-variant={variant} data-size={size}
    className={cx('ui-button', 'text-button', className)} />;
}
