import type { ButtonHTMLAttributes } from 'react';
import { cx } from '../../lib/cx';
import './switch.css';

interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'onClick' | 'role' | 'aria-checked'> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/** Keyboard-accessible on/off control with the same theme tokens as other UI controls. */
export function Switch({ checked, onCheckedChange, className, ...props }: SwitchProps) {
  return <button {...props} type="button" role="switch" aria-checked={checked}
    className={cx('ui-switch', className)} onClick={() => onCheckedChange(!checked)}>
    <span className="ui-switch__thumb" aria-hidden="true" />
  </button>;
}
