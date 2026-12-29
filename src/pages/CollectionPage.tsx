import { collectionLocation } from '../lib/collectionLocation';
import { ToolbarAddButton } from '../components/ui/ToolbarAddButton';
import { CollectionSummary } from '../components/collection/CollectionAnalytics';
import { useCollectionStats } from '../hooks/useCollectionStats';
import { Tabs } from '../components/ui/Tabs';
import { SearchToolbar } from '../components/SearchToolbar';
import type { SearchFilterField } from '../lib/searchFilterConfig';
import { Plus } from 'lucide-react';
import { Suspense } from 'react';
import { DrawerLoading } from '../components/DrawerLoading';

import { useMemo } from 'react';
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import shelfArt from '../assets/discvault-shelf.svg';
import { PageHeading } from '../components/PageHeading';
import { CopyCard } from '../components/collection/CopyCard';
import { useCollection } from '../context/CollectionContext';
import { useAuth } from '../context/AuthContext';
import { ApiState } from '../components/ApiState';
import { EmptyState } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import type { Copy, Edition, Game } from '../types';

interface CopyItem {
  copy: Copy;
  photos: string[];
  edition: Edition;
  game: Game;
  quantity: number;
  latestAt: number;
  /** Earliest row is the representative, so bulk edits do not flip card text. */
  firstAt: number;
}

/** Keep the same shelf mounted behind add/detail drawers and preserve its scroll. */
export function CollectionLayout() {
  return <><CollectionPage/><Suspense fallback={<CollectionPanelLoading/>}><Outlet/></Suspense></>;
}

function CollectionPanelLoading() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const close = () => navigate(collectionLocation(params));
  return <DrawerLoading title="Экземпляр коллекции" onClose={close} />;
}

/** Owned copies: every row is a concrete edition, not an abstract game. */
export function CollectionPage() {
  const { user, status } = useAuth();
  const {
    copies,
    editionById,
    games,
    removeEdition,
    isSyncing,
    syncError,
    isCatalogLoading,
    catalogError,
    refresh,
  } = useCollection();
  const analytics = useCollectionStats();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const activeTab = params.get('tab') === 'wishlist' ? 'wishlist' : 'acquired';
  const filterValues = {platform: params.get('platform') ?? '', region: params.get('region') ?? '', edition: params.get('edition') ?? '', condition: params.get('condition') ?? '', completeness: params.get('completeness') ?? ''};
  const setFilter = (key: string, value: string) => setParams(previous => {const next = new URLSearchParams(previous); if(value) next.set(key,value); else next.delete(key); return next;}, {replace:true});
  const resetFilters = () => setParams(previous => {const next = new URLSearchParams(previous); for(const key of ['q','platform','region','edition','condition','completeness']) next.delete(key); return next;}, {replace:true});

  const gamesById = useMemo(() => new Map(games.map((game) => [game.id, game])), [games]);

  const items = useMemo(() => {
    const byEdition = new Map<string, CopyItem>();

    for (const copy of copies) {
      const edition = editionById.get(copy.editionId);
      if (!edition) continue;

      const game = gamesById.get(edition.gameId);
      if (!game) continue;

      const createdAt = Date.parse(copy.createdAt);
      const groupKey = edition.id + ':' + (copy.collectionStatus === 'wishlist' ? 'wishlist' : 'acquired');
      const existing = byEdition.get(groupKey);

      if (existing) {
        existing.quantity += 1;
        existing.photos = createdAt < existing.firstAt ? [...copy.photos, ...existing.photos] : [...existing.photos, ...copy.photos];
        if (createdAt > existing.latestAt) {
          existing.latestAt = createdAt;
        }
        if (createdAt < existing.firstAt) {
          existing.copy = copy;
          existing.firstAt = createdAt;
        }
        continue;
      }

      byEdition.set(groupKey, {
        photos: [...copy.photos],
        copy,
        edition,
        game,
        quantity: 1,
        latestAt: createdAt,
        firstAt: createdAt,
      });
    }

    return [...byEdition.values()].sort((a, b) => b.latestAt - a.latestAt);
  }, [copies, editionById, gamesById]);


  const fieldValue = (item: CopyItem, key: keyof typeof filterValues) => key === 'platform' ? item.edition.platform : key === 'region' ? item.copy.region ?? item.edition.region : key === 'edition' ? item.edition.name : item.copy[key];
  const labels = {platform:'Платформа',region:'Регион',edition:'Издание',condition:'Состояние',completeness:'Комплектность'};
  const fields: SearchFilterField<keyof typeof filterValues>[] = (Object.keys(labels) as (keyof typeof filterValues)[]).map(key => ({id:'collection-'+key,key,label:labels[key],placeholder:'Все',options:[...new Set(items.map(item => fieldValue(item,key)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru',{numeric:true})).map(value => ({value,label:value}))}));
  const visibleItems = items.filter(item => (item.game.title + ' ' + item.edition.name).toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')) && (Object.keys(filterValues) as (keyof typeof filterValues)[]).every(key => !filterValues[key] || fieldValue(item,key) === filterValues[key]));


  return (
    <>
      <PageHeading
        eyebrow="MY SHELF / COLLECTION"
        title="Моя коллекция"
        description="Вещи, за которыми стоят ваши истории."
      />
      {user && analytics.data && <CollectionSummary stats={analytics.data}/>}
      {user && <ApiState loading={analytics.isLoading} error={analytics.error} onRetry={analytics.refresh} hasData={Boolean(analytics.data)}/>}
      <Tabs items={[{id:'acquired',label:`Приобретено (${copies.filter(c=>c.collectionStatus!=='wishlist').length})`},{id:'wishlist',label:`Желаемое (${copies.filter(c=>c.collectionStatus==='wishlist').length})`}]} value={activeTab} onChange={value=>setFilter('tab',value)} containerClassName="collection-status-tabs" buttonClassName="collection-status-tab" ariaLabel="Статус коллекции"/>
      <div className="collection-search-controls"><SearchToolbar idPrefix="collection" ariaLabel="Поиск и фильтры коллекции" searchPlaceholder="Найти игру или издание" query={query} fields={fields} filterValues={filterValues} onQueryChange={value => setFilter('q',value)} onFilterChange={setFilter} onReset={resetFilters} resultCountLabel=""
        actions={user ? <ToolbarAddButton label="Добавить" icon={<Plus size={16} aria-hidden="true"/>} onClick={()=>navigate(collectionLocation(params, 'new'))}/> : undefined}/></div>
      <ApiState loading={isSyncing || isCatalogLoading} error={syncError ?? catalogError} onRetry={refresh} hasData={items.length > 0} />
      {status === 'api' && !user && <div className="panel account-notice"><p>Войдите, чтобы увидеть свою коллекцию.</p><Link to="/account" className="btn-secondary">Войти</Link></div>}




      {items.length === 0 && (isSyncing || isCatalogLoading || syncError || catalogError || !user) ? null : items.length === 0 ? (
        <div className="market-empty collection-empty">
          <figure className="collection-empty__art">
            <img
              src={shelfArt}
              alt="Полка DiscVault с играми для приставок, картриджами и CRT-телевизором"
              width={1600}
              height={1000}
              decoding="async"
            />
          </figure>
          <p>В коллекции пока нет экземпляров. Откройте игру и добавьте нужное издание.</p>
          <Link className="market-compose-btn" to="/games">
            Перейти в каталог
          </Link>
        </div>
      ) : (
        <section className="collection-copy-grid" aria-label={activeTab==='wishlist'?'Желаемые издания':'Приобретённые издания'}>
          {!visibleItems.some(item => (item.copy.collectionStatus==='wishlist') === (activeTab==='wishlist')) && <EmptyState title={activeTab==='wishlist'?'Желаемые издания не найдены':'Приобретённые издания не найдены'} description="Добавьте издание или измените условия поиска." action={<><Button onClick={resetFilters}>Сбросить поиск и фильтры</Button><Button variant="brand" onClick={() => navigate(collectionLocation(params, 'new'))}>Добавить</Button></>} />}
          {visibleItems.filter(item=>(item.copy.collectionStatus==='wishlist')===(activeTab==='wishlist')).map(({copy,photos,edition,game,quantity})=><CopyCard key={edition.id} copy={copy} photos={photos} edition={edition} game={game} quantity={quantity} onOpen={()=>navigate(collectionLocation(params, edition.id))} onEdit={()=>navigate(collectionLocation(params, edition.id, true))} onRemove={()=>removeEdition(edition.id)}/>) }
        </section>
      )}

    </>
  );
}
