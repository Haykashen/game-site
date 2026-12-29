import { ErrorMessage } from '../components/ui/Feedback';
import { Select as FormSelect, Textarea as FormTextarea } from '../components/ui/FormControl';
import {ShowcasePostCard} from '../components/community/ShowcasePostCard';
import {ShowcasePostDrawer} from '../components/community/ShowcasePostDrawer';
import {clearCommunityFeeds, updateCommunityFeedSocial, removeCommunityFeedPost} from '../lib/communityFeedPager';
import type {CopyShareDto, Paginated, ShowcaseSocialDto} from '@discvault/shared';
import {useCallback, useEffect, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {Plus, Share2} from 'lucide-react';
import {apiRequest, errorMessage} from '../api/client';
import {useApiResource} from '../hooks/useApiResource';
import {useAuth} from '../context/AuthContext';
import {useCollection} from '../context/CollectionContext';
import {PageHeading} from '../components/PageHeading';
import {ApiState} from '../components/ApiState';
import {ModalShell} from '../components/ui/ModalShell';
import {MarketPhotoGallery} from '../components/market/MarketPhotoGallery';
const EMPTY: Paginated<CopyShareDto> = {items: [], total: 0, page: 1, pageSize: 24, hasMore: false};
export function ShowcasePage({composeOnly = false, onPublished}: {composeOnly?: boolean; onPublished?: () => void} = {}) {
  const {user} = useAuth();
  const {copies, editionById, games, isSyncing, isCatalogLoading} = useCollection();
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) => composeOnly ? Promise.resolve(EMPTY) : apiRequest<Paginated<CopyShareDto>>(`/api/v1/community/showcase?page=${page}&pageSize=24`, {signal}), [page, composeOnly]);
  const feed = useApiResource(`showcase:${user?.id ?? 'guest'}`, load, EMPTY);
  const [params, setParams] = useSearchParams();
  const [composing, setComposing] = useState(Boolean(params.get('copyId')) || params.get('compose') === '1');
  const [copyId, setCopyId] = useState(params.get('copyId') ?? '');
  const [caption, setCaption] = useState('');
  const [topic, setTopic] = useState('');
  const [opened, setOpened] = useState<CopyShareDto | null>(null);
  useEffect(() => {
    const id = params.get('post');
    const post = feed.data.items.find(item => item.id === id);
    if (post) setOpened(post);
  }, [params, feed.data.items]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const options = copies.filter(copy => editionById.has(copy.editionId));
  const chosen = options.find(copy => copy.id === copyId) ?? options[0];
  const chosenPhotos = chosen ? (chosen.useEditionCover ? editionById.get(chosen.editionId)?.coverImages ?? [] : chosen.photos) : [];
  const updateSocial = (id: string, social: ShowcaseSocialDto) => {
    updateCommunityFeedSocial(`${user?.id ?? 'guest'}:${user?.role ?? 'guest'}`, id, social);
    feed.setData(previous => ({...previous, items: previous.items.map(item => item.id === id ? {...item, ...social} : item)}));
    setOpened(previous => previous?.id === id ? {...previous, ...social} : previous);
  };
  const closeCompose = () => {if (!busy) {setComposing(false); setParams(previous => {const next = new URLSearchParams(previous); next.delete('compose'); next.delete('copyId'); next.delete('create'); return next;}, {replace: true}); setError('');}};
  const describe = (id: string) => {const edition = editionById.get(id); return edition ? `${games.find(game => game.id === edition.gameId)?.title ?? 'Игра'} · ${edition.name} · ${edition.platform}` : '';};
  async function unpublish(share: CopyShareDto) {
    if (busy || share.author.id !== user?.id) return;
    setBusy(true); setError('');
    try {await apiRequest(`/api/v1/community/showcase/${encodeURIComponent(share.id)}`, {method: 'DELETE'}); removeCommunityFeedPost(`${user?.id ?? 'guest'}:${user?.role ?? 'guest'}`, 'showcase', share.id); setOpened(null); setNotice('Публикация снята. Экземпляр остался в коллекции.'); await feed.refresh();}
    catch (cause) {setError(errorMessage(cause));} finally {setBusy(false);}
  }
  return <>{!composeOnly && <div className="showcase-feed-page">
    <PageHeading eyebrow="COMMUNITY / COLLECTION SHOWCASE" title="Витрина коллекций" description="Экземпляры с историей: делитесь находками, показывайте редкие издания и знакомьтесь с коллекциями других пользователей."
      />
    <div className="showcase-create-bar"><span>Поделитесь находкой из вашей коллекции…</span>{user ? <button type="button" className="btn-primary" onClick={() => {setError('');setComposing(true);}}><Plus size={17} aria-hidden="true" />Поделиться</button> : <Link className="btn-secondary" to="/account">Войти, чтобы поделиться</Link>}</div>
    <ApiState loading={feed.isLoading} error={feed.error} onRetry={feed.refresh} />
    {!composing && error && <ErrorMessage>{error}</ErrorMessage>}
    {notice && <p role="status">{notice}</p>}
    {!feed.isLoading && !feed.error && !feed.data.items.length && <div className="panel showcase-empty"><Share2 size={30} /><h2>Пока никто не поделился экземпляром</h2><p>Опубликуйте фотографии своей находки — она появится здесь.</p></div>}
    <section className="showcase-feed" aria-label="Публикации коллекционеров">{feed.data.items.map(share => <ShowcasePostCard key={share.id} post={share} onOpen={() => {setError(''); setOpened(share);}} onSocialChange={social => updateSocial(share.id, social)} />)}</section>
    {(page > 1 || feed.data.hasMore) && <div className="showcase-pagination"><button className="btn-secondary" disabled={page <= 1 || feed.isLoading} onClick={() => setPage(value => value - 1)}>Назад</button><span>Страница {page}</span><button className="btn-secondary" disabled={!feed.data.hasMore || feed.isLoading} onClick={() => setPage(value => value + 1)}>Далее</button></div>}
    </div>}
    <ModalShell isOpen={composing} onClose={closeCompose} labelledBy="share-copy-title">
      <h2 className="modal-title" id="share-copy-title">Поделиться экземпляром</h2>
      {!user ? <Link to="/account" className="btn-primary">Войти</Link> : isSyncing || isCatalogLoading ? <p role="status">Загружаем коллекцию…</p> : !options.length ? <p>Добавьте экземпляр в <Link to="/collection">свою коллекцию</Link>, чтобы опубликовать его здесь.</p> : <form className="market-form" onSubmit={async event => {
        event.preventDefault(); if (!chosen || busy) return;
        setBusy(true); setError('');
        try {await apiRequest('/api/v1/community/showcase', {method: 'POST', body: {copyId: chosen.id, topic, caption}}); setComposing(false); setParams(previous => {const next = new URLSearchParams(previous); next.delete('compose'); next.delete('copyId'); next.delete('create'); return next;}, {replace: true}); setCaption(''); setTopic(''); clearCommunityFeeds(); onPublished?.(); setNotice('Ваш экземпляр опубликован в ленте.'); if (page === 1) await feed.refresh(); else setPage(1);}
        catch (cause) {setError(errorMessage(cause));} finally {setBusy(false);}
      }}><fieldset disabled={busy} className="copy-form__fields showcase-compose-fields"><label className="form-label" htmlFor="share-copy">Экземпляр из моей коллекции</label><FormSelect id="share-copy" value={chosen?.id ?? ''} onChange={event => setCopyId(event.target.value)}>{options.map((copy, index) => <option key={copy.id} value={copy.id}>{describe(copy.editionId)} · экземпляр {index + 1}</option>)}</FormSelect>
        {chosen && <MarketPhotoGallery photos={chosenPhotos} title={describe(chosen.editionId)} expandable />}
        {chosen && !chosenPhotos.length && <p role="status" className="panel-hint">Экземпляр будет опубликован без изображения.</p>}
        <label className="form-label" htmlFor="share-topic">Тема</label><FormTextarea id="share-topic" rows={2} maxLength={200} value={topic} onChange={event => setTopic(event.target.value)} placeholder="Коротко о вашей находке…" />
        <label className="form-label" htmlFor="share-caption">Подпись к публикации</label><FormTextarea id="share-caption" rows={4} maxLength={1000} value={caption} onChange={event => setCaption(event.target.value)} placeholder="Расскажите о находке или истории экземпляра…" />
        <p className="panel-hint">Фотографии, состояние, комплектность, регион и подпись будут видны всем. Цена, дата покупки и личные заметки не публикуются. Повторная публикация обновит фото и подпись.</p>
        {error && <ErrorMessage>{error}</ErrorMessage>}<div className="market-form__actions"><button type="button" className="btn-secondary" onClick={closeCompose}>Отмена</button><button type="submit" className="btn-primary" >{busy ? 'Публикуем…' : 'Опубликовать'}</button></div></fieldset></form>}
      {!options.length && <button type="button" className="btn-secondary" onClick={closeCompose}>Закрыть</button>}
    </ModalShell>
    <ShowcasePostDrawer post={opened} onClose={() => setOpened(null)} onChange={social => {if (opened) updateSocial(opened.id, social);}} onUnpublish={() => {if (opened) void unpublish(opened);}} busy={busy} error={error} />
  </>;
}
