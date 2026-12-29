import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw, Rss } from 'lucide-react';
import type { CommunityFeedType, CopyShareDto, NewsPostDto, ShowcaseSocialDto } from '@discvault/shared';
import { apiRequest, errorMessage } from '../api/client';
import { mapNewsPost } from '../api/mappers';
import { useAuth } from '../context/AuthContext';
import { useCommunityFeed } from '../hooks/useCommunityFeed';
import { useApiResource } from '../hooks/useApiResource';
import { PageHeading } from '../components/PageHeading';
import { ApiState } from '../components/ApiState';
import { FeedNewsCard } from '../components/feed/FeedNewsCard';
import { ShowcasePostCard } from '../components/community/ShowcasePostCard';
import { ShowcasePostDrawer } from '../components/community/ShowcasePostDrawer';
import { NewsDrawer } from '../components/news/NewsDrawer';
import { FeedCreateMenu } from '../components/feed/FeedCreateMenu';
import { ShowcasePage } from './ShowcasePage';
import { CommunityActions } from '../components/community/CommunityActions';
import { ModalShell } from '../components/ui/ModalShell';
import { updateCommunityFeedSocial, removeCommunityFeedPost } from '../lib/communityFeedPager';
import '../styles/communityFeed.css';

type OpenPost = {kind: 'news'; post: NewsPostDto} | {kind: 'showcase'; post: CopyShareDto};
export function FeedPage() {const {user} = useAuth(); return <FeedWorkspace key={`${user?.id ?? 'guest'}:${user?.role ?? 'guest'}`} />;}
function FeedWorkspace() {
  const {user, status} = useAuth();
  const scope = `${user?.id ?? 'guest'}:${user?.role ?? 'guest'}`;
  const [params, setParams] = useSearchParams();
  const rawType = params.get('type');
  const type: CommunityFeedType = rawType === 'news' || rawType === 'showcase' ? rawType : 'all';
  const {state, pager, enabled, offline} = useCommunityFeed(type);
  const sentinel = useRef<HTMLDivElement>(null);
  const newsId = params.get('news') ?? '', postId = newsId ? '' : params.get('post') ?? '';
  const [busy, setBusy] = useState(false), [actionError, setActionError] = useState('');
  const loadPost = useCallback(async (signal: AbortSignal): Promise<OpenPost | null> => newsId
    ? {kind: 'news', post: await apiRequest<NewsPostDto>(`/api/v1/news/${encodeURIComponent(newsId)}`, {signal})}
    : postId ? {kind: 'showcase', post: await apiRequest<CopyShareDto>(`/api/v1/community/showcase/${encodeURIComponent(postId)}`, {signal})} : null, [newsId, postId]);
  const detail = useApiResource<OpenPost | null>(`feed-detail:${newsId}:${postId}`, loadPost, null);
  const close = () => {if (busy) return; const next = new URLSearchParams(params); next.delete('news'); next.delete('post'); setParams(next, {replace: true}); setActionError('');};
  const open = (kind: 'news' | 'showcase', id: string) => {const next = new URLSearchParams(params); next.delete('news'); next.delete('post'); next.set(kind === 'news' ? 'news' : 'post', id); setParams(next); setActionError('');};
  const updateSocial = (id: string, social: ShowcaseSocialDto) => {
    updateCommunityFeedSocial(scope, id, social);
    detail.setData(previous => previous?.kind === 'showcase' && previous.post.id === id ? {...previous, post: {...previous.post, ...social}} : previous);
  };
  useLayoutEffect(() => {
    let restoring = true;
    const target = pager.scrollY;
    const frame = requestAnimationFrame(() => {window.scrollTo(0, target); restoring = false;});
    const save = () => {if (!restoring) pager.scrollY = window.scrollY;};
    window.addEventListener('scroll', save, {passive: true});
    return () => {cancelAnimationFrame(frame); window.removeEventListener('scroll', save); if (!restoring) pager.scrollY = window.scrollY;};
  }, [pager]);
  useEffect(() => {
    if (!enabled || !sentinel.current || !state.cursor || state.loading || state.error || newsId || postId) return;
    const observer = new IntersectionObserver(entries => {if (entries.some(entry => entry.isIntersecting)) void pager.loadNext();}, {rootMargin: '350px'});
    observer.observe(sentinel.current); return () => observer.disconnect();
  }, [enabled, pager, state.cursor, state.loading, state.error, newsId, postId]);
  const refresh = async () => {window.scrollTo(0, 0); await pager.refresh();};
  const selectedShare = detail.data?.kind === 'showcase' ? detail.data.post : null;
  const selectedNews = detail.data?.kind === 'news' ? mapNewsPost(detail.data.post) : null;
  const loading = status === 'checking' || (enabled && !state.initialized && !state.error) || state.loading;
  return <div className="showcase-feed-page unified-feed"><PageHeading eyebrow="COMMUNITY / FEED" title="Лента" description="Новости и находки коллекционеров — в одном потоке." />
    {params.get('compose') === '1' && params.get('create') === 'news' && <CommunityActions kind="news" hideTrigger onPublished={() => {void pager.refresh();}} />}
    {params.get('compose') === '1' && params.get('create') === 'showcase' && <ShowcasePage composeOnly onPublished={() => {void pager.refresh();}} />}
    <div className="panel unified-feed__toolbar"><div role="group" aria-label="Что показывать в ленте">{([['all','Всё'],['news','Новости'],['showcase','Коллекции']] as const).map(([value,label]) => <button key={value} type="button" className={value === type ? 'btn-primary' : 'btn-secondary'} aria-pressed={value === type} onClick={() => {const next = new URLSearchParams(); if (value !== 'all') next.set('type', value); setParams(next);}}>{label}</button>)}</div><div className="unified-feed__actions">{user ? <FeedCreateMenu /> : <Link className="btn-primary" to="/account">Войти и опубликовать</Link>}<button type="button" className="btn-secondary" aria-label="Обновить ленту" disabled={loading || busy} onClick={() => void refresh()}><RefreshCw size={18} />Обновить</button></div></div>
    <div id="community-own-feed" />
    <ApiState loading={loading && !state.items.length} error={offline ? 'Сервер недоступен. Повторите загрузку.' : state.error} onRetry={() => pager.loadNext(true)} />
    {!loading && !state.error && enabled && !state.items.length && <div className="panel unified-feed__empty"><Rss size={36} /><h2>Публикаций пока нет</h2><p>Здесь появятся проверенные новости и публичные посты коллекционеров.</p></div>}
    <section className="showcase-feed" aria-label="Общая лента публикаций" aria-busy={state.loading}>{state.items.map(item => item.kind === 'news' ? <FeedNewsCard key={`news:${item.id}`} post={item.post} onOpen={() => open('news', item.id)} /> : <ShowcasePostCard key={`showcase:${item.id}`} post={item.post} sharePath="/feed" onOpen={() => open('showcase', item.id)} onSocialChange={social => updateSocial(item.id, social)} />)}</section>
    <div ref={sentinel} className="unified-feed__more">{state.loading && !!state.items.length && <p role="status">Загружаем следующие публикации…</p>}{state.cursor && <button className="btn-secondary" disabled={state.loading || !enabled} onClick={() => void pager.loadNext(true)}>Показать ещё</button>}{state.initialized && !state.cursor && !!state.items.length && <p>Вы посмотрели все публикации в этой ленте.</p>}</div>
    <ModalShell isOpen={Boolean(newsId || postId) && (detail.isLoading || Boolean(detail.error))} onClose={close} labelledBy="feed-detail-state-title"><h2 id="feed-detail-state-title">Публикация</h2><ApiState loading={detail.isLoading} error={detail.error} onRetry={detail.refresh} /><button className="btn-secondary" onClick={close}>Закрыть публикацию</button></ModalShell>
    <NewsDrawer post={selectedNews} game={undefined} onClose={close} />
    <ShowcasePostDrawer post={selectedShare} busy={busy} error={actionError} onClose={close} onChange={social => {if (selectedShare) updateSocial(selectedShare.id, social);}} onUnpublish={() => {if (!selectedShare || busy) return; setBusy(true); setActionError(''); void apiRequest(`/api/v1/community/showcase/${selectedShare.id}`, {method: 'DELETE'}).then(() => {removeCommunityFeedPost(scope, 'showcase', selectedShare.id); detail.setData(null); const next = new URLSearchParams(params); next.delete('post'); setParams(next, {replace: true});}).catch(error => setActionError(errorMessage(error))).finally(() => setBusy(false));}} />
  </div>;
}
