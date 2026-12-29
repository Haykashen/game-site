import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { browseContextKey } from '../lib/browseContext';
import { SessionCache } from '../lib/sessionCache';

const positions = new SessionCache<number>(100);

/** Restore after cached/asynchronous lists have laid out; never scroll a drawer's background. */
export function useBrowseContext() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const {user, status} = useAuth();
  const scope = `${status}:${user?.id ?? 'guest'}:${user?.role ?? 'guest'}`;
  const key = browseContextKey(location.pathname, location.search);
  const previous = useRef({scope, key, path: location.pathname});
  useEffect(() => {
    const previousMode = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {window.history.scrollRestoration = previousMode;};
  }, []);
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = {scope, key, path: location.pathname};
    let restoring = false, frame = 0;
    const target = positions.get(scope, key) ?? 0;
    const shouldRestore = last.scope !== scope || (last.key !== key && (last.path !== location.pathname || navigationType === 'POP'));
    let observer: ResizeObserver | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {restoring = false; observer?.disconnect(); clearTimeout(timer);};
    if (shouldRestore) {
      restoring = true;
      const restore = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          window.scrollTo({top: target, behavior: 'instant'});
          if (Math.abs(window.scrollY - target) < 2) stop();
        });
      };
      observer = new ResizeObserver(restore);
      observer.observe(document.querySelector('main') ?? document.body);
      timer = setTimeout(stop, 8000);
      restore();
    }
    const save = () => {if (!restoring) positions.set(scope, key, window.scrollY);};
    const interrupt = () => {stop(); cancelAnimationFrame(frame); save();};
    const keydown = (event: KeyboardEvent) => {if (['PageDown','PageUp','Home','End','ArrowDown','ArrowUp',' '].includes(event.key)) interrupt();};
    window.addEventListener('scroll', save, {passive: true});
    window.addEventListener('wheel', interrupt, {passive: true});
    window.addEventListener('touchstart', interrupt, {passive: true});
    window.addEventListener('keydown', keydown);
    return () => {
      save(); stop(); cancelAnimationFrame(frame);
      window.removeEventListener('scroll', save); window.removeEventListener('wheel', interrupt);
      window.removeEventListener('touchstart', interrupt); window.removeEventListener('keydown', keydown);
    };
  }, [scope, key, location.pathname, navigationType]);
}
