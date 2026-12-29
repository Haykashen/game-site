import type { CommunityFeedItem, CommunityFeedPage, CommunityFeedType, ShowcaseSocialDto } from '@discvault/shared';
import { apiRequest, errorMessage } from '../api/client';
import { requestFreshReads } from '../api/readCache';

type State = {items: CommunityFeedItem[]; cursor: string | null; loading: boolean; initialized: boolean; error: string | null};
export class CommunityFeedPager {
  private state: State = {items: [], cursor: null, loading: false, initialized: false, error: null};
  private listeners = new Set<() => void>();
  private controller: AbortController | null = null;
  private generation = 0;
  private retryRefresh = false;
  scrollY = 0;
  constructor(private load: (cursor: string | null, signal: AbortSignal) => Promise<CommunityFeedPage>) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {this.listeners.add(listener); return () => {this.listeners.delete(listener);};};
  private publish(state: State) {this.state = state; this.listeners.forEach(listener => listener());}
  ensure = async () => {if (!this.state.initialized && !this.state.error) await this.loadNext();};
  loadNext = async (retry = false): Promise<void> => {
    if (retry && this.retryRefresh) return this.refresh();
    if (this.state.loading || (this.state.error && !retry) || (this.state.initialized && !this.state.cursor)) return;
    const controller = new AbortController(); this.controller = controller;
    const generation = ++this.generation, cursor = this.state.cursor;
    this.publish({...this.state, loading: true, error: null});
    try {
      const page = await this.load(cursor, controller.signal);
      if (controller.signal.aborted || generation !== this.generation) return;
      if (!Array.isArray(page.items) || (page.nextCursor !== null && typeof page.nextCursor !== 'string') || (page.nextCursor !== null && page.nextCursor === cursor)) throw new Error('Сервер повторил страницу ленты. Обновите ленту.');
      const seen = new Set(this.state.items.map(item => `${item.kind}:${item.id}`));
      const additions = page.items.filter(item => {const key = `${item.kind}:${item.id}`; if (seen.has(key)) return false; seen.add(key); return true;});
      if (page.nextCursor && !additions.length) throw new Error('Сервер вернул пустую страницу с продолжением. Повторите загрузку.');
      this.publish({items: [...this.state.items, ...additions], cursor: page.nextCursor, initialized: true, loading: false, error: null});
    } catch (cause) {
      if (!controller.signal.aborted && generation === this.generation) this.publish({...this.state, loading: false, error: errorMessage(cause)});
    }
  };
  dispose = () => {this.generation++; this.controller?.abort(); if (this.state.loading) this.publish({...this.state, loading: false});};
  refresh = async (): Promise<void> => {
    this.dispose();
    const controller = new AbortController(); this.controller = controller;
    requestFreshReads(controller.signal);
    const generation = ++this.generation;
    this.publish({...this.state, loading: true, error: null});
    try {
      const page = await this.load(null, controller.signal);
      if (controller.signal.aborted || generation !== this.generation) return;
      if (!Array.isArray(page.items) || (page.nextCursor !== null && typeof page.nextCursor !== 'string')) throw new Error('Сервер вернул некорректную страницу ленты.');
      const seen = new Set<string>();
      const items = page.items.filter(item => {const key = `${item.kind}:${item.id}`; if (seen.has(key)) return false; seen.add(key); return true;});
      if (page.nextCursor && !items.length) throw new Error('Сервер вернул пустую страницу с продолжением. Повторите загрузку.');
      this.retryRefresh = false; this.scrollY = 0;
      this.publish({items, cursor: page.nextCursor, initialized: true, loading: false, error: null});
    } catch (cause) {
      if (!controller.signal.aborted && generation === this.generation) {
        this.retryRefresh = true;
        this.publish({...this.state, loading: false, error: errorMessage(cause)});
      }
    }
  };
  updateSocial = (id: string, social: ShowcaseSocialDto) => {this.publish({...this.state, items: this.state.items.map(item => item.kind === 'showcase' && item.id === id ? {...item, post: {...item.post, ...social}} : item)});};
  remove = (kind: CommunityFeedItem['kind'], id: string) => {this.publish({...this.state, items: this.state.items.filter(item => item.kind !== kind || item.id !== id)});};
}
const pagers = new Map<string, CommunityFeedPager>();
export function getCommunityFeedPager(scope: string, type: CommunityFeedType) {
  const key = `${scope}:${type}`;
  let pager = pagers.get(key);
  if (!pager) {
    pager = new CommunityFeedPager((cursor, signal) => apiRequest<CommunityFeedPage>(`/api/v1/community/feed?type=${type}${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`, {signal}));
    pagers.set(key, pager);
  }
  return pager;
}
export function clearCommunityFeeds() {pagers.forEach(pager => pager.dispose()); pagers.clear();}
export function updateCommunityFeedSocial(scope: string, id: string, social: ShowcaseSocialDto) {pagers.forEach((pager, key) => {if (key.startsWith(scope + ':')) pager.updateSocial(id, social);});}
export function removeCommunityFeedPost(scope: string, kind: CommunityFeedItem['kind'], id: string) {pagers.forEach((pager, key) => {if (key.startsWith(scope + ':')) pager.remove(kind, id);});}
