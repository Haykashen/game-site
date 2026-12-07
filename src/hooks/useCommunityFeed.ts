import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { CommunityFeedType } from '@discvault/shared';
import { useAuth } from '../context/AuthContext';
import { getCommunityFeedPager } from '../lib/communityFeedPager';

export function useCommunityFeed(type: CommunityFeedType) {
  const {user, status} = useAuth();
  const scope = `${user?.id ?? 'guest'}:${user?.role ?? 'guest'}`;
  const pager = useMemo(() => getCommunityFeedPager(scope, type), [scope, type, status]);
  const state = useSyncExternalStore(pager.subscribe, pager.getSnapshot, pager.getSnapshot);
  useEffect(() => {
    if (status === 'api') void pager.ensure();
    return () => pager.dispose();
  }, [pager, status]);
  return {state, pager, enabled: status === 'api', offline: status === 'offline'};
}
