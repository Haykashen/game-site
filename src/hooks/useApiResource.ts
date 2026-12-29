import { useCallback, useEffect, useRef, useState } from 'react';
import type { SetStateAction } from 'react';
import { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { requestFreshReads } from '../api/readCache';
import { SessionCache } from '../lib/sessionCache';

const snapshots = new SessionCache<unknown>();

/** API-only state. Responses and mutations cannot cross account boundaries. */
export function useApiResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>, empty: T) {
  const { status, user } = useAuth();
  const scope = status + ':' + (user?.id ?? 'guest') + ':' + (user?.role ?? 'guest');
  const identity = key + ':' + scope;
  const cached = snapshots.get(scope, key) as T | undefined;
  const currentKey = useRef(identity);
  currentKey.current = identity;
  const sequence = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const [state, setState] = useState({ key: identity, data: cached ?? empty, loading: true, error: null as string | null });

  const loadResource = useCallback(async (fresh: boolean) => {
    if (status !== 'api') return;
    controller.current?.abort();
    const next = new AbortController();
    if (fresh) requestFreshReads(next.signal);
    controller.current = next;
    const request = ++sequence.current;
    setState((previous) => ({ key: identity, data: previous.key === identity ? previous.data : (snapshots.get(scope, key) as T | undefined) ?? empty, loading: true, error: null }));
    try {
      const data = await load(next.signal);
      if (currentKey.current === identity && request === sequence.current && !next.signal.aborted) {
        snapshots.set(scope, key, data);
        setState({ key: identity, data, loading: false, error: null });
      }
    } catch (cause) {
      if (currentKey.current === identity && request === sequence.current && !next.signal.aborted) {
        setState(previous => ({ key: identity, data: previous.key === identity ? previous.data : empty, loading: false, error: errorMessage(cause) }));
      }
    }
  }, [empty, identity, load, status, scope, key]);

  const refresh = useCallback(() => loadResource(true), [loadResource]);

  useEffect(() => {
    void loadResource(false);
    return () => { controller.current?.abort(); sequence.current += 1; };
  }, [loadResource]);

  const setData = useCallback((update: SetStateAction<T>) => {
    if (currentKey.current !== identity) return;
    controller.current?.abort();
    sequence.current += 1;
    setState((previous) => {
      const data = previous.key === identity ? previous.data : empty;
      const next = typeof update === 'function' ? (update as (value: T) => T)(data) : update;
      snapshots.set(scope, key, next);
      return { key: identity, data: next, loading: false, error: null };
    });
  }, [empty, identity, scope, key]);

  return {
    data: status === 'api' ? (state.key === identity ? state.data : cached ?? empty) : empty,
    isLoading: status === 'checking' || (status === 'api' && (state.key !== identity || state.loading)),
    error: status === 'offline' ? 'Сервер недоступен. Проверьте соединение и повторите загрузку.' : state.key === identity ? state.error : null,
    refresh, setData,
  };
}
