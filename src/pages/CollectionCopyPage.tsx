import { ErrorMessage } from '../components/ui/Feedback';
import { Select as FormSelect, Input as FormInput, Textarea as FormTextarea } from '../components/ui/FormControl';
import { collectionLocation } from '../lib/collectionLocation';
import { LocalizationSelect } from '../components/ui/LocalizationSelect';
import { ConditionInput } from '../components/collection/ConditionInput';
import { GameCombobox } from '../components/ui/GameCombobox';
import { Combobox } from '../components/ui/Combobox';
import { QuantityControl } from '../components/collection/QuantityControl';
import { ArrowLeft, ExternalLink, Pencil, Save, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiState } from '../components/ApiState';
import { CopyPhotoGallery } from '../components/collection/CopyPhotoGallery';
import { CompletenessCombobox } from '../components/collection/CompletenessCombobox';
import { GameActions } from '../components/modal/GameActions';
import { IconButton } from '../components/ui/IconButton';
import { ModalShell } from '../components/ui/ModalShell';
import { MoneyInput } from '../components/ui/MoneyInput';

import { UnsavedChangesDialog } from '../components/ui/UnsavedChangesDialog';
import { useCollection } from '../context/CollectionContext';
import { useAuth } from '../context/AuthContext';
import { REGIONS } from '../data/reference';
import { completenessLabel, formatPurchaseDate } from '../lib/collection';
import { acquiredCopyDraft, copyEditorDetails, copyEditorDirty, copyEditorValues } from '../lib/copyEditor';
import type { CopyEditorValues } from '../lib/copyEditor';
import { formatMarketCondition } from '../lib/market';
import { formatMoneyInput } from '../lib/moneyInput';
import type { Copy, Edition, Game } from '../types';

export function CollectionCopyPage() {
  const {editionId} = useParams();
  const {user} = useAuth();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const {copies, editionById, games, isSyncing, isCatalogLoading, syncError, catalogError, refresh} = useCollection();
  const group = useMemo(() => copies.filter(copy => (editionById.get(copy.editionId)?.id ?? copy.editionId) === editionId).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)), [copies, editionById, editionId]);
  const edition = editionById.get(editionId ?? '');
  const game = games.find(item => item.id === edition?.gameId);
  const copy = group[0];
  return <>
    {user && copy && edition && game ? <CollectionCopyDetail key={`${user.id}:${edition.id}:${search.get('acquire') === '1' ? 'acquire' : 'view'}`} copy={copy} group={group} edition={edition} game={game} initiallyEditing={search.get('edit') === '1'} initiallyAcquiring={search.get('acquire') === '1' && copy.collectionStatus === 'wishlist'} /> : <ModalShell isOpen onClose={() => navigate(collectionLocation(search))} labelledBy="copy-loading-title" contentClassName="copy-detail-modal">
      <h2 id="copy-loading-title">Экземпляр коллекции</h2>
      <ApiState loading={isSyncing || isCatalogLoading} error={syncError ?? catalogError} onRetry={refresh} />
      {!isSyncing && !isCatalogLoading && !syncError && !catalogError && <p>Экземпляр не найден в вашей коллекции.</p>}
      <button type="button" className="btn-secondary" onClick={() => navigate(collectionLocation(search))}><ArrowLeft size={16} />В коллекцию</button>
    </ModalShell>}
  </>;
}

interface DetailProps {copy: Copy; group: Copy[]; edition: Edition; game: Game; initiallyEditing: boolean; initiallyAcquiring?: boolean; creating?: boolean; seedEditions?: readonly Edition[]}
/** Data comes exclusively from the signed-in owner's collection, never the public catalog. */
export function CollectionCopyDetail({copy, group, game: initialGame, edition: initialEdition, initiallyEditing, initiallyAcquiring = false, creating = false, seedEditions = []}: DetailProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const {updateEdition, addCopy, setEditionQuantity, copies, games: catalogGames, editions: catalogEditions, syncError} = useCollection();
  const games = useMemo(() => [...new Map([initialGame, ...catalogGames].filter(item => item.id).map(item => [item.id, item])).values()], [initialGame, catalogGames]);
  const editions = useMemo(() => [...new Map([initialEdition, ...seedEditions, ...catalogEditions].filter(item => item.id).map(item => [item.id, item])).values()], [initialEdition, seedEditions, catalogEditions]);
  const platformLabel = (value: string) => value.replace(/^ps([1-5])$/i, 'PlayStation $1').replace(/^psp$/i, 'PlayStation Portable').replace(/^ps vita$/i, 'PlayStation Vita');
  const [platform, setPlatform] = useState(initialEdition.platform.toLowerCase());
  const [platformQuery, setPlatformQuery] = useState('');
  const [platformOpen, setPlatformOpen] = useState(false);
  const platformOptions = [...new Set(editions.map(item => item.platform.toLowerCase()))].sort().map(value => ({value,label:platformLabel(value)})).filter(item => item.label.toLowerCase().includes(platformQuery.toLowerCase()));
  const platformGames = games.filter(item => !platform || editions.some(ed => ed.gameId === item.id && ed.platform.toLowerCase() === platform));
  const [selectedGame, setSelectedGame] = useState(initialGame.id);
  const [selectedEdition, setSelectedEdition] = useState(initialEdition.id);
  const [editionQuery, setEditionQuery] = useState('');
  const [editionOpen, setEditionOpen] = useState(false);
  const game = games.find(item => item.id === selectedGame) ?? initialGame;
  const edition = editions.find(item => item.id === selectedEdition) ?? initialEdition;
  const editionOptions = editions.filter(item => item.gameId === selectedGame && (!platform || item.platform.toLowerCase() === platform) && (item.name+' '+item.platform+' '+item.region).toLowerCase().includes(editionQuery.toLowerCase())).map(item => ({value:item.id,label:item.name+' · '+item.platform+' · '+item.region}));
  const photos = useMemo(() => [...new Set(group.flatMap(item => item.photos).filter(Boolean))], [group]);
  const current = useMemo(() => copyEditorValues(copy, edition, photos, group.length), [copy, edition, photos, group.length]);
  const [session, setSession] = useState<{initial: CopyEditorValues; draft: CopyEditorValues} | null>(() => initiallyEditing || initiallyAcquiring ? {initial: current, draft: initiallyAcquiring ? acquiredCopyDraft(current) : {...current, photos: [...current.photos]}} : null);
  const [saving, setSaving] = useState(false);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [pending, setPending] = useState<{target: string | null} | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const editing = session !== null;
  const dirty = session !== null && (copyEditorDirty(session.initial, session.draft) || selectedEdition !== initialEdition.id || creating && Boolean(selectedEdition));
  const values = session?.draft ?? current;
  const busy = saving || processingPhotos;
  const regions = useMemo(() => [...new Set([...REGIONS, 'EUR', 'USA', 'JPN', 'KOR', 'ASIA', 'WORLD', edition.region, values.region])].filter(Boolean), [edition.region, values.region]);
  const update = <K extends keyof CopyEditorValues>(field: K, value: CopyEditorValues[K]) => {
    setSession(previous => previous ? {...previous, draft: {...previous.draft, [field]: value}} : previous);
    setError(''); setNotice('');
  };
  const clearEditingParam = useCallback(() => setSearch(previous => {const next = new URLSearchParams(previous); next.delete('edit'); next.delete('acquire'); return next;}, {replace: true}), [setSearch]);
  const endEditing = useCallback((target: string | null = null) => {
    setSession(null); setPending(null); setError('');
    if (target) navigate(target); else clearEditingParam();
  }, [navigate, clearEditingParam]);
  const requestExit = useCallback((target: string | null) => {
    if (busy) return;
    if (dirty) setPending({target}); else endEditing(target);
  }, [busy, dirty, endEditing]);

  useEffect(() => {
    if (!dirty && !busy) return;
    const unload = (event: BeforeUnloadEvent) => {event.preventDefault(); event.returnValue = '';};
    // Links in the surrounding shell must not discard an in-progress edit either.
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || !['http:', 'https:'].includes(url.protocol)) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault(); event.stopPropagation(); requestExit(url.pathname + url.search + url.hash);
    };
    window.addEventListener('beforeunload', unload); document.addEventListener('click', click, true);
    return () => {window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true);};
  }, [dirty, busy, requestExit]);

  async function save(target: string | null = null) {
    if (!session || !dirty || busy) return;
    if (!selectedGame || !selectedEdition) {setError('Выберите игру и издание.');return;}
    setError('');
    let details;
    try {details = copyEditorDetails(session.initial, session.draft);}
    catch (cause) {setPending(null); setError(cause instanceof Error ? cause.message : 'Проверьте реквизиты.'); return;}
    setSaving(true);
    try {
      const existingQuantity = copies.filter(item => item.editionId === edition.id).length;
      const saved = creating ? await addCopy(edition.id, {...details, photos: values.photos}) : await updateEdition(initialEdition.id, {...details, editionId: edition.id});
      if (saved && creating && values.quantity > 1) await setEditionQuantity(edition.id, existingQuantity + values.quantity);
      if (saved) {
        const movedToAcquired = session.initial.collectionStatus === 'wishlist' && values.collectionStatus === 'acquired';
        const destination = new URLSearchParams(search);
        if (movedToAcquired) destination.set('tab', 'acquired');
        endEditing(target ?? (movedToAcquired || creating || edition.id !== initialEdition.id ? collectionLocation(destination, edition.id) : null));
        setNotice('Изменения сохранены.');
      }
      else setPending(null);
    } finally {setSaving(false);}
  }
  const composeUrl = (kind: 'listing' | 'auction') => `${kind === 'auction' ? '/auctions' : '/listings/sales'}?compose=1&game=${encodeURIComponent(game.id)}&editionId=${encodeURIComponent(edition.id)}`;
  const wished = (values.collectionStatus ?? 'acquired') === 'wishlist';
  const condition = formatMarketCondition(copy.condition);
  return <ModalShell isOpen onClose={() => requestExit(collectionLocation(search))} labelledBy="copy-detail-title" contentClassName="copy-detail-modal">
    <form className={`copy-detail${editing ? ' is-editing' : ''}`} onSubmit={event => {event.preventDefault(); void save();}}>
      <header className="copy-detail__header">
        <div><div className="modal-header-meta"><span className="copy-detail__eyebrow"><span className="eyebrow-dot" />ЭКЗЕМПЛЯР</span><span className="meta-chip">Моя коллекция</span></div><h2 className="modal-title" id="copy-detail-title">{creating ? 'Добавить экземпляр' : game.title}</h2></div>
        <div className="copy-detail__header-actions"><IconButton className="copy-detail__edit" label={editing ? 'Завершить редактирование' : 'Редактировать экземпляр'} title={editing ? 'Завершить редактирование' : 'Редактировать экземпляр'} aria-label={editing ? 'Завершить редактирование' : 'Редактировать экземпляр'} aria-pressed={editing} disabled={busy} onClick={() => {
          if (editing) requestExit(null);
          else {setSearch(previous => {const next = new URLSearchParams(previous); next.set('edit', '1'); return next;}, {replace:true}); setSession({initial: current, draft: {...current, photos: [...current.photos]}}); setNotice(''); setError('');}
        }}><Pencil size={20} aria-hidden="true" /></IconButton><IconButton label="Сохранить изменения" title="Сохранить изменения" disabled={!dirty || busy} onClick={() => void save()}><Save size={17} aria-hidden="true" /></IconButton><IconButton label="Закрыть экземпляр" title="Закрыть экземпляр" disabled={busy} onClick={() => requestExit(collectionLocation(search))}><X size={20} /></IconButton></div>
      </header>
      <div className="copy-detail__overview">
        <CopyPhotoGallery coverPhotos={edition.coverImages} useEditionCover={values.useEditionCover ?? false} onUseEditionCoverChange={next => update('useEditionCover', next)} photos={values.photos} title={game.title} caption={`${edition.name} · ${edition.platform}`} editing={editing} disabled={saving} onBusyChange={setProcessingPhotos} onChange={next => update('photos', next)} />
        <div className="copy-detail__specs">
          <dl className="copy-detail__facts">
            <div><dt>Статус коллекции</dt><dd>{editing ? <FormSelect aria-label="Статус коллекции" disabled={saving} value={values.collectionStatus ?? 'acquired'} onChange={event=>update('collectionStatus',event.target.value as 'acquired'|'wishlist')}><option value="acquired">Приобретено</option><option value="wishlist">Желаемое / в планах</option></FormSelect> : wished ? 'Желаемое / в планах' : 'Приобретено'}</dd></div>
            <div><dt>Платформа</dt><dd>{editing ? <Combobox id="copy-platform" value={platformOpen ? platformQuery : platformLabel(platform)} options={platformOptions} selectedValues={[platform]} label="Платформы" placeholder="Найти платформу…" open={platformOpen} onOpen={() => {setPlatformOpen(true);setPlatformQuery('');}} onClose={() => setPlatformOpen(false)} onQueryChange={setPlatformQuery} onSelect={item => {setPlatform(item.value);setSelectedGame('');setSelectedEdition('');setPlatformOpen(false);}} emptyText="Платформы не найдены" /> : platformLabel(edition.platform)}</dd></div>
            <div><dt>Игра</dt><dd>{editing ? <GameCombobox id="copy-game" games={platformGames} value={selectedGame} onChange={id => {setSelectedGame(id);setSelectedEdition('');}} /> : <button type="button" className="market-game-link" onClick={() => requestExit(`/games?game=${encodeURIComponent(game.id)}`)}>{game.title}</button>}</dd></div>
            <div><dt>Издание</dt><dd>{editing ? <Combobox id="copy-edition" value={editionOpen ? editionQuery : selectedEdition ? edition.name+' · '+edition.platform : ''} options={editionOptions} selectedValues={[selectedEdition]} label="Издания" placeholder="Выберите издание игры…" open={editionOpen} onOpen={() => {setEditionOpen(true);setEditionQuery('');}} onClose={() => setEditionOpen(false)} onQueryChange={setEditionQuery} onSelect={item => {setSelectedEdition(item.value);setEditionOpen(false);}} emptyText="Выберите игру или уточните поиск" /> : edition.name}</dd></div>
            <div><dt>Предмет</dt><dd>{editing ? <FormSelect aria-label="Предмет"><option value="game">Игра / издание</option></FormSelect> : 'Игра / издание'}</dd></div>


            <div><dt>{editing ? <label htmlFor="copy-region">Регион</label> : 'Регион'}</dt><dd>{editing ? <FormSelect id="copy-region" value={values.region} disabled={saving} onChange={event => update('region', event.target.value)}><option value="">Не указан</option>{regions.map(region => <option key={region}>{region}</option>)}</FormSelect> : (copy.region ?? edition.region) || 'Не указан'}</dd></div>
            <div><dt>{editing ? <label htmlFor="copy-localization">Локализация</label> : 'Локализация'}</dt><dd>{editing ? <LocalizationSelect id="copy-localization" value={values.localizationId ?? ''} currentLabel={copy.localization} disabled={busy} onChange={value => update('localizationId', value)}/> : copy.localization || 'Не указано'}</dd></div>
            {!wished && <div><dt>{editing ? <label htmlFor="copy-condition">Состояние</label> : 'Состояние'}</dt><dd>{editing ? <ConditionInput id="copy-condition" value={values.condition} disabled={saving} onChange={next => update('condition', next)} /> : <span className="copy-detail__condition">{condition || 'Не указано'}</span>}</dd></div>}
            <div><dt>{editing ? <label htmlFor="copy-completeness">Комплектность</label> : 'Комплектность'}</dt><dd>{editing ? <fieldset disabled={saving} className="copy-detail__inline-fieldset"><CompletenessCombobox id="copy-completeness" value={values.completeness} onChange={next => update('completeness', next)} /></fieldset> : completenessLabel(copy.completeness) || 'Не указана'}</dd></div>
            {!wished && <div><dt>{editing ? <label htmlFor="copy-date">Дата покупки</label> : 'Дата покупки'}</dt><dd>{editing ? <FormInput id="copy-date" type="date" disabled={saving} value={values.purchaseDate} onChange={event => update('purchaseDate', event.target.value)} /> : formatPurchaseDate(copy.purchaseDate) || 'Не указана'}</dd></div>}
            {!wished && <div><dt>{editing ? <label htmlFor="copy-price">Цена покупки</label> : 'Цена покупки'}</dt><dd>{editing ? <fieldset disabled={saving} className="copy-detail__inline-fieldset"><MoneyInput id="copy-price" value={values.purchasePrice} onChange={next => update('purchasePrice', next)} /></fieldset> : <span className="copy-detail__price">{copy.purchasePrice === null ? 'Не указана' : `${formatMoneyInput(String(copy.purchasePrice))} ₽`}</span>}</dd></div>}
            {!wished && <div><dt>Количество</dt><dd><QuantityControl quantity={values.quantity} disabled={busy} onChange={quantity => {
            if (editing) update('quantity', quantity);
            else {setSession({initial: current, draft: {...current, quantity}}); setNotice('');}
          }} /></dd></div>}
          </dl>
          {!wished && <section className="copy-detail__contents"><h3>Состав комплекта</h3><div>{edition.contents.length ? edition.contents.map((item, index) => <span key={`${index}:${item}`}>{item}</span>) : <span>Комплект не указан</span>}</div></section>}
          {editing && group.length > 1 && <p className="copy-detail__hint">Реквизиты и фотографии применятся ко всем экземплярам этого издания.</p>}
        </div>
      </div>
      <div className="copy-detail__actions"><button type="button" className="btn-primary" disabled={busy} onClick={() => requestExit(`/feed?type=showcase&compose=1&create=showcase&copyId=${encodeURIComponent(copy.id)}`)}><ExternalLink size={17} />Поделиться</button><GameActions auctionDisabled={wished} onPlaceListing={() => requestExit(composeUrl('listing'))} onPlaceAuction={() => requestExit(composeUrl('auction'))} /></div>
      <section className="copy-detail__notes"><h3>{editing ? <label htmlFor="copy-notes">Заметки</label> : 'Заметки'}</h3>{editing ? <FormTextarea id="copy-notes" rows={3} maxLength={2000} disabled={saving} value={values.notes} onChange={event => update('notes', event.target.value)} /> : <p>{copy.notes || 'Заметки пока не добавлены.'}</p>}</section>
      {(error || syncError) && <ErrorMessage>{error || syncError}</ErrorMessage>}
      {notice && <p role="status">{notice}</p>}
      {editing && <div className="copy-detail__save"><button type="button" className="btn-secondary" disabled={busy} onClick={() => requestExit(null)}>Отмена</button><button className="btn-primary" type="submit" disabled={busy}>{saving ? 'Сохраняем…' : processingPhotos ? 'Обработка фото…' : 'Сохранить'}</button></div>}
    </form>
    {pending && <UnsavedChangesDialog busy={busy} error={error || syncError || undefined} onContinue={() => setPending(null)} onDiscard={() => endEditing(pending.target)} onSave={() => void save(pending.target)} />}
  </ModalShell>;
}
