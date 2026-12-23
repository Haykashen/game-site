import { useCallback } from 'react';
import type { CollectionStatsDto } from '@discvault/shared';
import { fetchCollectionStats } from '../api/collection';
import { useCollection } from '../context/CollectionContext';
import { useAuth } from '../context/AuthContext';
import { useApiResource } from './useApiResource';

export function useCollectionStats() {
  const {user} = useAuth();
  const {copies} = useCollection();
  // Reload after collection mutations as well as when the authenticated account changes.
  const load = useCallback((signal: AbortSignal) => user ? fetchCollectionStats(signal) : Promise.resolve(null), [user?.id, copies]);
  return useApiResource<CollectionStatsDto | null>('collection-stats', load, null);
}
