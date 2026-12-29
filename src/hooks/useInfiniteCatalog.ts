import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { fetchCatalogPage, type CatalogSearch } from '../api/catalog';
import { useAuth } from '../context/AuthContext';
import { CatalogPager, type CatalogPageState } from '../lib/catalogPager';
import { SessionCache } from '../lib/sessionCache';
import type { CatalogFilters } from '../types';
import { useDebouncedValue } from './useDebouncedValue';

const snapshots = new SessionCache<CatalogPageState>(6);

export function useInfiniteCatalog(filters: CatalogFilters) {
  const {status, user} = useAuth();
  const scope = `${status}:${user?.id ?? 'guest'}:${user?.role ?? 'guest'}`;
  const query = JSON.stringify({statusId: filters.statusId, q: filters.query.trim(), platform: filters.platform, genre: filters.genre, region: filters.region, edition: filters.edition, year: filters.yearRange});
  const debounced = useDebouncedValue(query);
  const pager = useMemo(() => {
    const search = JSON.parse(debounced) as CatalogSearch;
    return new CatalogPager((page, signal) => fetchCatalogPage(search, page, signal), snapshots.get(scope, debounced));
    // Account changes must reset server-provided ownership counts as well.
  }, [debounced, scope]);
  const state = useSyncExternalStore(pager.subscribe, pager.getSnapshot, pager.getSnapshot);
  useEffect(() => {
    if (status === 'api') void (pager.getSnapshot().page ? pager.refresh() : pager.loadNext());
    return () => {pager.dispose(); snapshots.set(scope, debounced, pager.getSnapshot());};
  }, [pager, status, scope, debounced]);
  return {
    ...state,
    loading: status === 'checking' || (status === 'api' && state.page === 0 && !state.error) || state.loading,
    error: status === 'offline' ? 'Сервер недоступен. Повторите загрузку после восстановления соединения.' : state.error,
    loadMore: pager.loadNext,
    refresh: pager.refresh,
    canLoad: status === 'api' && query === debounced,
  };
}
