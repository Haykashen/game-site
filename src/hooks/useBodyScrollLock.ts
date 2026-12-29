import { useEffect } from 'react';

let locks = 0;
let restore: (() => void) | null = null;

/** Prevents the page behind the drawer from scrolling, without a layout jump. */
export function useBodyScrollLock(isLocked: boolean): void {
  useEffect(() => {
    if (!isLocked) return;
    locks += 1;

    if (locks === 1) {

    const { body } = document;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;

    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    restore = () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
    }
    return () => {locks -= 1; if (locks === 0) {restore?.(); restore = null;}};
  }, [isLocked]);
}
