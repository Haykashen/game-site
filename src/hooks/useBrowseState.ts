import { useCallback, useContext, useRef, useState } from 'react';
import type { SetStateAction } from 'react';
import { UNSAFE_LocationContext } from 'react-router-dom';
import { useOptionalAuth } from '../context/AuthContext';
import { SessionCache } from '../lib/sessionCache';

const values = new SessionCache<unknown>(100);

/** Local list controls survive route unmounts without persisting user data to disk. */
export function useBrowseState<T>(name: string, initial: T) {
  const pathname = useContext(UNSAFE_LocationContext)?.location.pathname ?? 'standalone';
  const auth = useOptionalAuth();
  const user = auth?.user, status = auth?.status ?? 'standalone';
  const scope = `${status}:${user?.id ?? 'guest'}:${user?.role ?? 'guest'}`;
  const key = `${pathname}:${name}`;
  const identity = `${scope}:${key}`;
  const current = useRef(identity); current.current = identity;
  const cached = values.get(scope, key) as T | undefined;
  const [state, setState] = useState({identity, value: cached ?? initial});
  const set = useCallback((update: SetStateAction<T>) => {
    if (current.current !== identity) return;
    setState(previous => {
      const before = previous.identity === identity ? previous.value : (values.get(scope, key) as T | undefined) ?? initial;
      const value = typeof update === 'function' ? (update as (previous: T) => T)(before) : update;
      values.set(scope, key, value);
      return {identity, value};
    });
  }, [scope, key, identity, initial]);
  return [state.identity === identity ? state.value : cached ?? initial, set] as const;
}
