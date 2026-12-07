import type { NewsPostDto } from './community.js';
import type { CopyShareDto } from './showcase.js';
export type CommunityFeedType = 'all' | 'news' | 'showcase';
export type FeedNewsSummary = Pick<NewsPostDto, 'id' | 'title' | 'excerpt' | 'category' | 'author' | 'publishedAt' | 'gameId' | 'tags'>;
export type CommunityFeedItem =
  | {kind: 'news'; id: string; at: string; post: FeedNewsSummary}
  | {kind: 'showcase'; id: string; at: string; post: CopyShareDto};
export interface CommunityFeedPage {items: CommunityFeedItem[]; nextCursor: string | null}
