import { useBrowseState } from '../hooks/useBrowseState';
import { useEffect, useState } from 'react';
import type { ServerMonitoringDto } from '@discvault/shared';
import { Activity, AlertTriangle, CheckCircle2, RefreshCw, Server } from 'lucide-react';
import { apiRequest, errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PageHeading } from '../components/PageHeading';
import { AdminAccessNotice } from '../components/admin/AdminAccessNotice';
import { ServerChart } from '../components/admin/ServerChart';
import { IconButton } from '../components/ui/IconButton';
import '../styles/serverMonitoring.css';

const bytes = (value: number | null | undefined) => value === null || value === undefined ? 'Нет данных' : `${(value / 1024 ** 3).toLocaleString('ru-RU', {maximumFractionDigits: 2})} ГБ`;
const percent = (value: number | null | undefined) => value === null || value === undefined ? 'Нет данных' : `${value.toLocaleString('ru-RU', {maximumFractionDigits: 1})}%`;
const date = (value: string | null | undefined) => value ? new Date(value).toLocaleString('ru-RU') : 'Нет данных';

export function AdminServerPage() {
  const {isAdmin, status, user} = useAuth();
  const [period, setPeriod] = useBrowseState('period', '24h');
  const [retry, setRetry] = useState(0);
  const identity = `${user?.id}:${status}:${period}`;
  const [state, setState] = useState({identity: '', data: null as ServerMonitoringDto | null, error: '', busy: true});
  useEffect(() => {
    if (!isAdmin || status !== 'api') return;
    const controller = new AbortController();
    let busy = false;
    const refresh = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      setState(previous => ({identity, data: previous.identity === identity ? previous.data : null, error: '', busy: true}));
      try {
        const data = await apiRequest<ServerMonitoringDto>(`/api/v1/admin/server?period=${period}`, {signal: controller.signal});
        if (!controller.signal.aborted) setState({identity, data, error: '', busy: false});
      } catch (error) {
        if (!controller.signal.aborted) setState(previous => ({identity, data: previous.identity === identity ? previous.data : null, error: errorMessage(error), busy: false}));
      } finally {busy = false;}
    };
    const update = () => {void refresh();};
    update();
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {controller.abort(); window.clearInterval(timer); document.removeEventListener('visibilitychange', update);};
  }, [identity, period, retry, isAdmin, status]);
  if (!isAdmin || status !== 'api') return <AdminAccessNotice />;
  const data = state.identity === identity ? state.data : null;
  const point = data?.latest;
  const alerts = data?.alerts.filter(alert => !alert.resolvedAt) ?? [];
  const stale = point && Date.now() - Date.parse(point.at) > 180_000;
  const cards = [
    {label: 'Состояние API', value: state.error ? 'Нет связи' : data?.enabled ? stale ? 'Данные устарели' : 'Работает' : data ? 'Сбор выключен' : 'Проверяем', hint: `Последнее измерение: ${date(point?.at)}`},
    {label: 'База данных', value: !point ? 'Нет данных' : point.databaseUp ? 'Доступна' : 'Недоступна', hint: point?.databaseMs === null || point?.databaseMs === undefined ? 'Проверка SELECT 1 раз в минуту' : `Ответ: ${Math.round(point.databaseMs)} мс`},
    {label: 'CPU системы', value: percent(point?.cpuPercent), hint: 'Средняя загрузка между измерениями · Linux /proc'},
    {label: 'Память системы', value: percent(point?.memoryPercent), hint: `${bytes(point?.memoryUsedBytes)} из ${bytes(point?.memoryTotalBytes)} · API: ${bytes(point?.processMemoryBytes)}`},
    {label: 'Свободно на диске хранилища', value: bytes(point?.diskFreeBytes), hint: `Объём: ${bytes(point?.diskTotalBytes)} · файловая система загрузок`},
    {label: 'Ответ API · p95', value: point?.p95Ms === null || point?.p95Ms === undefined ? 'Нет запросов' : `${Math.round(point.p95Ms)} мс`, hint: 'В это время укладываются 95% запросов; при >10 тыс. используется выборка'},
  ];
  return <div className="server-page">
    <PageHeading eyebrow="ADMIN / SERVER" title="Сервер" description="Состояние сервисов, нагрузка и предупреждения." />
    <div className="panel server-toolbar"><div role="group" aria-label="Период графиков">{[['1h', 'Час'], ['24h', 'Сутки'], ['7d', 'Неделя']].map(([value, label]) => <button key={value} type="button" className={period === value ? 'btn-primary' : 'btn-secondary'} aria-pressed={period === value} onClick={() => setPeriod(value!)}>{label}</button>)}</div><span>Измерения раз в минуту · история 7 дней</span><IconButton label="Обновить показатели сервера" disabled={state.busy && state.identity === identity} onClick={() => setRetry(value => value + 1)}><RefreshCw size={18} /></IconButton></div>
    {state.identity === identity && state.error && <div className="panel server-warning" role="alert"><AlertTriangle size={20} /><div>{state.error}{data && <p>Показаны последние полученные данные. Они могут быть устаревшими.</p>}</div></div>}
    {!data && <p role="status">{state.error ? 'Не удалось получить показатели.' : 'Загружаем состояние сервера…'}</p>}
    {data && <>
      {!data.enabled && <div className="panel server-warning"><Activity size={20} />Фоновый сбор выключен. Для локального запуска включите MONITORING_ENABLED; в production он включается автоматически.</div>}
      {alerts.length ? <section className="panel server-alerts" aria-label="Текущие предупреждения"><h3><AlertTriangle size={20} />Требуют внимания · {alerts.length}</h3>{alerts.map(alert => <div key={alert.code} className={`server-alert server-alert--${alert.level}`}><strong>{alert.level === 'critical' ? 'Критично' : 'Предупреждение'}</strong><p>{alert.message}</p><small>С {date(alert.since)}</small></div>)}</section> : data.enabled && <div className="panel server-ok"><CheckCircle2 size={20} />Активных предупреждений нет</div>}
      <div className="server-kpis">{cards.map(card => <article className="panel server-kpi" key={card.label}><span>{card.label}</span><strong>{card.value}</strong><small>{card.hint}</small></article>)}</div>
      <div className="server-charts">
        <ServerChart title="CPU и оперативная память" points={data.history} unit="%" maximum={100} series={[{label: 'CPU', color: 'var(--server-green)', value: item => item.cpuPercent}, {label: 'Память', color: 'var(--server-violet)', value: item => item.memoryPercent}]} />
        <ServerChart title="Свободное место на диске" points={data.history} unit="ГБ" series={[{label: 'Свободно', color: 'var(--server-green)', value: item => item.diskFreeBytes === null ? null : item.diskFreeBytes / 1024 ** 3}]} />
        <ServerChart title="Запросы и ошибки API" points={data.history} unit="/мин" series={[{label: 'Запросы', color: 'var(--server-green)', value: item => item.requests * 60 / item.intervalSeconds}, {label: '5xx', color: 'var(--server-pink)', value: item => item.errors5xx * 60 / item.intervalSeconds}, {label: '429', color: 'var(--server-amber)', value: item => item.limited429 * 60 / item.intervalSeconds}]} />
        <ServerChart title="Время ответа API" points={data.history} unit="мс" series={[{label: 'Максимум минутных p95', color: 'var(--server-violet)', value: item => item.p95Ms}]} />
      </div>
      <p className="server-note">На длинных периодах CPU, память и p95 показывают максимумы внутри группы измерений. Проверки здоровья, сама страница мониторинга и загрузки фотографий исключены из статистики запросов.</p>
      <div className="server-charts"><section className="panel server-info"><h3>Резервные копии</h3><dl><div><dt>Последняя подтверждённая</dt><dd>{date(data.backup?.completedAt)}</dd></div><div><dt>База данных</dt><dd>{bytes(data.backup?.databaseBytes)}</dd></div><div><dt>Фотографии</dt><dd>{bytes(data.backup?.uploadsBytes)}</dd></div><div><dt>Запас места для публикации</dt><dd>{bytes(data.backup?.requiredFreeBytes)}</dd></div></dl><p>Данные обновляет процедура публикации после проверки файлов копии. Это не подтверждает пробное восстановление. Если копия старше 48 часов, появляется предупреждение.</p></section>
        <section className="panel server-info"><h3><Server size={18} />Приложение и наблюдение</h3><dl><div><dt>Версия</dt><dd>{data.revision?.slice(0, 12) ?? 'Локальная сборка'}</dd></div><div><dt>API запущен</dt><dd>{date(data.startedAt)}</dd></div><div><dt>История на диске</dt><dd>{data.storageHealthy ? 'Запись работает' : 'Ошибка записи'}</dd></div><div><dt>Внешние оповещения</dt><dd>Не подключены</dd></div></dl><p>Запланировано: подключить внешний канал оповещений о сбое и восстановлении сервера. Канал выберем отдельно. Независимые проверки GitHub Actions пока выключены; включим их после проверки доставки оповещений.</p></section></div>
      <section className="panel server-info"><h3>Недавние события</h3>{data.alerts.filter(alert => alert.resolvedAt).slice(-10).reverse().map(alert => <p key={`${alert.code}:${alert.since}`}><CheckCircle2 size={15} />{alert.message}<small>Устранено: {date(alert.resolvedAt)}</small></p>)}{!data.alerts.some(alert => alert.resolvedAt) && <p>Устранённых предупреждений пока нет.</p>}</section>
    </>}
  </div>;
}
