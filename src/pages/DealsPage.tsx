import { EmptyState } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { useCallback } from 'react';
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
  const query = params.get('q') ?? '';
  const patch = (key: string, value: string) => setParams(previous => {const next = new URLSearchParams(previous); if (value) next.set(key, value); else next.delete(key); if (key !== 'page') next.delete('page'); return next;}, {replace: true});
  const setQuery = (value: string) => patch('q', value);
  const q = useDebouncedValue(query);
  const role = params.get('role') ?? '';
  const setRole = (value: string) => patch('role', value);
  const statusId = params.get('statusId') ?? '';
  const setStatusId = (value: string) => patch('statusId', value);
  const rawPage = Number(params.get('page') ?? 1);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const setPage = (value: number) => patch('page', value > 1 ? String(value) : '');
  const statusField = useStatusFilter('Deal');
  const load = useCallback((signal: AbortSignal) => listDeals({role: role === 'buyer' || role === 'seller' ? role : 'all', page, pageSize: 20, ...(entryId ? {entryId} : {}), ...(statusId ? {statusId} : {}), q}, signal), [role, page, entryId, statusId, q]);
  const result = useApiResource(`deals:${userId}:${role}:${page}:${entryId}:${statusId}:${q}`, load, EMPTY);
  const reset = () => setParams({}, {replace: true});
  return <div className="deals-page"><PageHeading title="Сделки" eyebrow="MY SHELF / DEALS" description="Обсудите условия в чате. Покупатель подтверждает получение, после чего обе стороны могут оставить отзыв." />
    <SearchToolbar<'role' | 'statusId'> idPrefix="deals" ariaLabel="Поиск и фильтры сделок" searchPlaceholder="Найти предмет или контрагента" query={query} filterValues={{role,statusId}} fields={[{id: 'deal-role', key: 'role', label: 'Ваша роль', placeholder: 'Все роли', options: [{value: 'buyer', label: 'Покупатель / получатель'}, {value: 'seller', label: 'Продавец / автор'}]}, {...statusField, key: 'statusId'}]} resultCountLabel={`${result.data.total} сделок`} onQueryChange={value => {setQuery(value);}} onFilterChange={(key, value) => {if (key === 'role') setRole(value); else setStatusId(value);}} onReset={reset} actions={<button className="btn-secondary" disabled={result.isLoading} onClick={() => void result.refresh()}><RefreshCw size={16} />Обновить</button>} hint={entryId ? 'Сделки по выбранному лоту. Сбросьте фильтры, чтобы увидеть все.' : 'Оплата и доставка согласуются сторонами напрямую.'} />
    <ApiState hasData={result.data.items.length > 0} loading={result.isLoading} error={result.error} onRetry={result.refresh} />
    {!result.isLoading && !result.error && !result.data.items.length && <EmptyState title="Сделки не найдены" description="Измените условия поиска или найдите предложение в маркете." action={<><Button onClick={reset}>Сбросить фильтры</Button><Link to="/listings" className="btn-secondary">К объявлениям</Link></>} />}
    {result.data.items.map(deal => <DealCard key={deal.id} deal={deal} userId={userId} onRefresh={result.refresh} />)}
    <div className="catalog-pagination"><button className="btn-secondary" disabled={page === 1 || result.isLoading} onClick={() => setPage(page - 1)}>Назад</button><span>Страница {page}</span><button className="btn-secondary" disabled={!result.data.hasMore || result.isLoading} onClick={() => setPage(page + 1)}>Далее</button></div>
  </div>;
}
