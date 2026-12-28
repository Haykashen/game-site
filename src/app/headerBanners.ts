import type { NavSectionId } from './navigation';

export type HeaderBannerTone =
  | 'lime'
  | 'amber'
  | 'pink'
  | 'emerald'
  | 'violet'
  | 'muted';

export interface HeaderBannerMeta {
  /** Small monospace label shown above the page title. */
  readonly kicker: string;
  readonly tone: HeaderBannerTone;
}

export const HEADER_BANNERS: Record<NavSectionId, HeaderBannerMeta> = {
  feed: {kicker: 'COMMUNITY / FEED', tone: 'emerald'},
  deals: {kicker: 'MY SHELF / DEALS', tone: 'emerald'},
  adminServer: {kicker: 'ADMIN / SERVER', tone: 'emerald'},
  showcase: {kicker: 'COMMUNITY / COLLECTION SHOWCASE', tone: 'emerald'},
  games: { kicker: 'COMMUNITY / CATALOG', tone: 'lime' },
  auctions: { kicker: 'MARKET / AUCTIONS', tone: 'amber' },
  listings: { kicker: 'MARKET / LISTINGS', tone: 'pink' },
  sales: { kicker: 'MARKET / SALES', tone: 'pink' },
  purchases: { kicker: 'MARKET / PURCHASES', tone: 'amber' },
  exchange: { kicker: 'MARKET / EXCHANGE', tone: 'violet' },
  chats: {kicker:'SHELF / MESSAGES',tone:'violet'},
  discussions: { kicker: 'COMMUNITY / DISCUSSIONS', tone: 'violet' },
  news: { kicker: 'COMMUNITY / NEWS', tone: 'amber' },
  collection: { kicker: 'SHELF / COLLECTION', tone: 'emerald' },
  notifications: { kicker: 'SETTINGS / NOTIFICATIONS', tone: 'violet' },
  notificationSettings: { kicker: 'SETTINGS / NOTIFICATIONS', tone: 'violet' },
  achievements: { kicker: 'SHELF / ACHIEVEMENTS', tone: 'lime' },
  stats: { kicker: 'SHELF / STATISTICS', tone: 'lime' },
  account: { kicker: 'SETTINGS / ACCOUNT', tone: 'violet' },
  settings: { kicker: 'SETTINGS / GENERAL', tone: 'muted' },
  analytics: { kicker: 'ADMIN / ANALYTICS', tone: 'lime' },
  marketReview: { kicker: 'MODERATION / REVIEW', tone: 'amber' },
  admin: { kicker: 'ADMIN / REPORTS', tone: 'pink' },
  adminUsers: { kicker: 'ADMIN / USERS', tone: 'violet' },
  adminReference: { kicker: 'ADMIN / REFERENCE', tone: 'violet' },
  adminData: { kicker: 'ADMIN / DATA', tone: 'violet' },
};

export const PROFILE_BANNER: HeaderBannerMeta = {
  kicker: 'PROFILE / COLLECTOR',
  tone: 'violet',
};

export const DEFAULT_BANNER: HeaderBannerMeta = {
  kicker: 'DISCVAULT / ARCHIVE',
  tone: 'lime',
};
