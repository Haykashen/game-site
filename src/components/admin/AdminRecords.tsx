import { ErrorMessage } from '../ui/Feedback';
import { useBrowseState } from '../../hooks/useBrowseState';
import { Input as FormInput, Select as FormSelect } from '../ui/FormControl';
import { IconButton } from '../ui/IconButton';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { adminOptionLabel, adminRecordKey, type AdminField, type AdminRecord, type AdminTable, type Paginated } from '@discvault/shared';
import { fetchAdminRecords } from '../../api/adminData';
import { useAuth } from '../../context/AuthContext';
import { useApiResource } from '../../hooks/useApiResource';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { AdminDataTable, type AdminColumn } from './AdminDataTable';
import { AdminRecordDialog, type AdminEditor } from './AdminRecordDialog';
const EMPTY: Paginated<AdminRecord> = {items: [], total: 0, page: 1, pageSize: 20, hasMore: false};
const fieldValue = (value: AdminRecord[string] | undefined) => value === null || value === undefined ? '—' : Array.isArray(value) ? value.join(', ') : typeof value === 'boolean' ? value ? 'Да' : 'Нет' : String(value);

function ColumnFilter({field, value, onChange}: {field: AdminField; value: string; onChange: (value: string) => void}) {
  if (field.type === 'boolean' || field.type === 'enum' || field.options.length) return <FormSelect className="form-control admin-users__column-input" aria-label={`Фильтр: ${field.label}`} value={value} onChange={(event) => onChange(event.target.value)}>
    <option value="">Все</option>{(field.type === 'boolean' ? ['true', 'false'] : field.options).map((option) => <option key={option} value={option}>{adminOptionLabel(option)}</option>)}
  </FormSelect>;
  return <FormInput className="form-control admin-users__column-input" aria-label={`Фильтр: ${field.label}`} type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'search'} step={field.type === 'number' ? 1 : undefined} value={value} placeholder={field.reference ? 'ID записи' : 'Фильтр…'} onChange={(event) => onChange(event.target.value)} />;
}

export function AdminRecords({table, relatedUserId, gameId}: {table: AdminTable; relatedUserId?: string; gameId?: string}) {
  const {user} = useAuth();
  const [search, setSearch] = useBrowseState(`${table.name}:${relatedUserId ?? "all"}:${gameId ?? ""}:search`, '');
  const [filters, setFilters] = useBrowseState<Record<string, string>>(`${table.name}:${relatedUserId ?? "all"}:${gameId ?? ""}:filters`, {});
  const [sortBy, setSortBy] = useBrowseState(`${table.name}:${relatedUserId ?? "all"}:${gameId ?? ""}:sortBy`, table.fields.some((field) => field.name === 'createdAt') ? 'createdAt' : table.primaryKey[0]!);
  const [sortDir, setSortDir] = useBrowseState<'asc' | 'desc'>(`${table.name}:${relatedUserId ?? "all"}:${gameId ?? ""}:sortDir`, 'desc');
  const [page, setPage] = useBrowseState(`${table.name}:${relatedUserId ?? "all"}:${gameId ?? ""}:page`, 1);
  const [editor, setEditor] = useState<AdminEditor | null>(null);
  const [notice, setNotice] = useState('');
  const queryDraft = useMemo(() => ({search, filters}), [search, filters]);
  const debounced = useDebouncedValue(queryDraft);
  const [applied, setApplied] = useState(debounced);
  const lastDraft = useRef(debounced);
  useEffect(() => {if (lastDraft.current === debounced) return; lastDraft.current = debounced; setApplied(debounced); setPage(1);}, [debounced]);
  const load = useCallback((signal: AbortSignal) => fetchAdminRecords(table.name, {...applied, filters: {...applied.filters, ...(gameId ? {gameId} : {})}, ...(relatedUserId ? {relatedUserId} : {}), sortBy, sortDir, page, pageSize: 20}, signal), [table.name, applied, gameId, relatedUserId, sortBy, sortDir, page]);
  const result = useApiResource(`admin:${user?.id}:${table.name}:${relatedUserId ?? 'all'}`, load, EMPTY);
  useEffect(() => {
    if (!result.isLoading && !result.error && page > 1 && !result.data.items.length) setPage(Math.max(1, Math.ceil(result.data.total / 20)));
  }, [result.isLoading, result.error, result.data, page]);
  const columns: AdminColumn<AdminRecord>[] = table.fields.filter((field) => field.type !== 'password' && !(table.fields.some(item => item.name === 'statusId') && ['status', 'moderationStatus'].includes(field.name))).map((field) => ({
    key: field.name, label: field.label, sortable: field.type !== 'list',
    render: (record) => <span className="admin-data__cell" title={fieldValue(record[field.name])}>{field.type === 'date' && record[field.name] ? field.dateOnly ? new Date(String(record[field.name])).toLocaleDateString('ru-RU', {timeZone: 'UTC'}) : new Date(String(record[field.name])).toLocaleString('ru-RU') : field.type === 'enum' && record[field.name] ? adminOptionLabel(String(record[field.name])) : fieldValue(record[field.name])}</span>,
    filter: <ColumnFilter field={field} value={filters[field.name] ?? ''} onChange={(value) => setFilters((previous) => ({...previous, [field.name]: value}))} />,
  }));
  async function saved() {setNotice('Изменения сохранены.'); await result.refresh();}
  return <>
    <div className="admin-data__toolbar">
      <FormInput type="search" aria-label="Поиск по таблице" placeholder="Поиск по таблице…" value={search} maxLength={200} onChange={(event) => setSearch(event.target.value)} />
      <button className="btn-secondary" type="button" disabled={result.isLoading} onClick={() => void result.refresh()}><RefreshCw size={15} />Обновить</button>
      {table.canCreate && <button className="btn-primary" type="button" onClick={() => setEditor({mode: 'create', key: null})}><Plus size={15} />Добавить запись</button>}
    </div>
    {table.name === 'Session' && <p className="admin-data__help">Сессии создаются при входе. Здесь можно проверить активность и отозвать доступ.</p>}
    {notice && <p role="status" className="admin-data__help">{notice}</p>}
    {result.error && <ErrorMessage onRetry={() => void result.refresh()}>{result.error}</ErrorMessage>}
    <AdminDataTable storageKey={table.name + (gameId ? ":game" : ":data")} label={table.label} columns={columns} rows={result.data.items} rowKey={(record) => adminRecordKey(table, record)} sortBy={sortBy} sortDir={sortDir} onSort={(key) => {setSortBy(key); setSortDir(key === sortBy && sortDir === 'asc' ? 'desc' : 'asc'); setPage(1);}} loading={result.isLoading} total={result.data.total} page={page} pageSize={20} onPage={setPage} hasFilters={Boolean(search || Object.values(filters).some(Boolean))} onReset={() => {setSearch(''); setFilters({}); setPage(1);}} actions={(record) => <>
      {table.canEdit && <IconButton  label="Редактировать запись" onClick={() => setEditor({mode: 'edit', key: adminRecordKey(table, record)})}><Pencil size={15} /></IconButton>}
      {table.canDelete && <IconButton variant="danger"  label={table.name === 'Session' ? 'Отозвать сессию' : 'Удалить запись'} onClick={() => setEditor({mode: 'delete', key: adminRecordKey(table, record)})}><Trash2 size={15} /></IconButton>}
    </>} />
    {editor && <AdminRecordDialog key={`${editor.mode}:${editor.key}`} table={table} editor={editor} {...(gameId ? {fixedValues: {gameId}} : {})} onClose={() => setEditor(null)} onSaved={saved} />}
  </>;
}

