import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { DealDto, Paginated } from '@discvault/shared';
import { RefreshCw } from 'lucide-react';
import { listDeals } from '../api/deals';
import { PageHeading } from '../components/PageHeading';
import { DealCard } from '../components/DealCard';
import { ApiState } from '../components/ApiState';
import { SearchToolbar } from '../components/SearchToolbar';
import { useAuth } from '../context/AuthContext';
import { useApiResource } from '../hooks/useApiResource';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useStatusFilter } from '../hooks/useStatusFilter';
import '../styles/deals.css';
const EMPTY: Paginated<DealDto> = {items: [], total: 0, page: 1, pageSize: 20, hasMore: false};
export function DealsPage() {const {user} = useAuth(); return user ? <DealWorkspace key={user.id} userId={user.id} /> : <><PageHeading title="Сделки" eyebrow="MY SHELF / DEALS" description="Договорённости, завершение и отзывы." /><div className="panel account-notice"><p>Войдите, чтобы увидеть свои сделки.</p><Link className="btn-primary" to="/account">Войти</Link></div></>;}
function DealWorkspace({userId}: {userId: string}) {
  const [params, setParams] = useSearchParams();
  const entryId = params.get('entry') ?? '';
  const [query, setQuery] = useState('');
  const q = useDebouncedValue(query);
  const [role, setRole] = useState('');
  const [statusId, setStatusId] = useState('');
  const [page, setPage] = useState(1);
  const statusField = useStatusFilter('Deal');
  const load = useCallback((signal: AbortSignal) => listDeals({role: role === 'buyer' || role === 'seller' ? role : 'all', page, pageSize: 20, ...(entryId ? {entryId} : {}), ...(statusId ? {statusId} : {}), q}, signal), [role, page, entryId, statusId, q]);
  const result = useApiResource(`deals:${userId}:${role}:${page}:${entryId}:${statusId}:${q}`, load, EMPTY);
  const reset = () => {setQuery(''); setRole(''); setStatusId(''); setPage(1); setParams({});};
  return <div className="deals-page"><PageHeading title="Сделки" eyebrow="MY SHELF / DEALS" description="Обсудите условия в чате. Покупатель подтверждает получение, после чего обе стороны могут оставить отзыв." />
    <SearchToolbar<'role' | 'statusId'> idPrefix="deals" ariaLabel="Поиск и фильтры сделок" searchPlaceholder="Найти предмет или контрагента" query={query} filterValues={{role,statusId}} fields={[{id: 'deal-role', key: 'role', label: 'Ваша роль', placeholder: 'Все роли', options: [{value: 'buyer', label: 'Покупатель / получатель'}, {value: 'seller', label: 'Продавец / автор'}]}, {...statusField, key: 'statusId'}]} resultCountLabel={`${result.data.total} сделок`} onQueryChange={value => {setQuery(value); setPage(1);}} onFilterChange={(key, value) => {if (key === 'role') setRole(value); else setStatusId(value); setPage(1);}} onReset={reset} actions={<button className="btn-secondary" disabled={result.isLoading} onClick={() => void result.refresh()}><RefreshCw size={16} />Обновить</button>} hint={entryId ? 'Сделки по выбранному лоту. Сбросьте фильтры, чтобы увидеть все.' : 'Оплата и доставка согласуются сторонами напрямую.'} />
    <ApiState loading={result.isLoading} error={result.error} onRetry={result.refresh} />
    {!result.isLoading && !result.error && !result.data.items.length && <div className="panel account-notice"><p>По выбранным условиям сделок пока нет.</p><Link to="/listings" className="btn-secondary">К объявлениям</Link></div>}
    {!result.error && result.data.items.map(deal => <DealCard key={deal.id} deal={deal} userId={userId} onRefresh={result.refresh} />)}
    <div className="catalog-pagination"><button className="btn-secondary" disabled={page === 1 || result.isLoading} onClick={() => setPage(value => value - 1)}>Назад</button><span>Страница {page}</span><button className="btn-secondary" disabled={!result.data.hasMore || result.isLoading} onClick={() => setPage(value => value + 1)}>Далее</button></div>
  </div>;
}
