import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import type { ButtonVariant } from './Button';

export type IconButtonSize = 'tiny' | 'xs' | 'sm' | 'md' | 'lg';
export type IconButtonVariant = ButtonVariant;

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  /** Accessible name — these buttons are icon-only. */
  label: string;
  transparent?: boolean;
  size?: IconButtonSize;
  variant?: IconButtonVariant;
  shape?: 'rounded' | 'circle';
  iconSize?: number;
  children: ReactNode;
}

/** Round icon-only button used in the navbar and the modal header. */
export function IconButton({
  label,
  transparent = false,
  size = 'md',
  variant = 'default',
  shape = 'rounded',
  iconSize,
  className,
  children,
  style,
  type = 'button',
  title,
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={title ?? label}
      data-size={size}
      data-variant={transparent ? 'ghost' : variant}
      data-shape={shape}
      className={cx('ui-button', 'btn-icon', 'icon-button', className)}
      style={{ ...style, ...(iconSize === undefined ? {} : { '--icon-button-icon-size': `${iconSize}px` }) } as CSSProperties}
    >
      {children}
    </button>
  );
}
