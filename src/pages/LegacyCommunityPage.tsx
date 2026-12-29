import { Navigate, useLocation } from 'react-router-dom';
import { legacyCommunityFeedUrl } from '../lib/communityRoutes';

export function LegacyCommunityPage({ kind }: { kind: 'news' | 'showcase' }) {
  const { search } = useLocation();
  return <Navigate replace to={legacyCommunityFeedUrl(kind, search)} />;
}
