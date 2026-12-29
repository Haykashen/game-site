import type { ComponentPropsWithRef } from 'react';
import { cx } from '../../lib/cx';

/** Native controls with one shared appearance, validation and disabled states. */
export function Input({className, ...props}: ComponentPropsWithRef<'input'>) {
  return <input {...props} className={cx('form-control', className)} />;
}
export function Select({className, ...props}: ComponentPropsWithRef<'select'>) {
  return <select {...props} className={cx('form-control', className)} />;
}
export function Textarea({className, ...props}: ComponentPropsWithRef<'textarea'>) {
  return <textarea {...props} className={cx('form-control', className)} />;
}
