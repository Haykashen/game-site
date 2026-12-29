import { useBrowseState } from '../../hooks/useBrowseState';
import { ChevronDown, Library, Wallet } from 'lucide-react';
import type { CollectionStatsDto } from '@discvault/shared';
import { collectionYears } from '../../lib/collectionYears';
import '../../styles/collectionAnalytics.css';

const colors = ['#bafa50','#a58aea','#6cb7b5','#dfaf64','#7298e3','#d68dad'];
const money = (value: number) => new Intl.NumberFormat('ru-RU', {style:'currency',currency:'RUB',maximumFractionDigits:2}).format(value);
function Legend({stats, cost = false}: {stats: CollectionStatsDto; cost?: boolean}) {
  return <div className="ca-legend">{stats.platforms.map((p,i) => <span key={p.platform}><i style={{background:colors[i%colors.length]}} />{p.platform} · {cost ? money(p.totalSpent) : p.copies}</span>)}</div>;
}
export function CollectionSummary({stats}: {stats: CollectionStatsDto}) {
  let end = 0;
  const stops = stats.platforms.map((p,i) => {const start=end; end+=stats.copiesCount ? p.copies/stats.copiesCount*100 : 0; return `${colors[i%colors.length]} ${start}% ${end}%`;});
  return <section className="ca-summary" aria-label="Ваша коллекция сегодня">
    <article className="ca-panel"><div className="ca-panel-title"><span><Wallet size={18}/>Стоимость коллекции</span><small>Цены покупки</small></div><div className="ca-value ca-money">{money(stats.totalSpent)}</div><p>Стоимость указана у <b>{stats.pricedCopiesCount} из {stats.copiesCount}</b> экземпляров</p><div className="ca-composition" aria-label="Стоимость по платформам">{stats.platforms.map((p,i) => <span key={p.platform} style={{flex:stats.totalSpent ? p.totalSpent/stats.totalSpent : 0, background:colors[i%colors.length]}} />)}</div><Legend stats={stats} cost /></article>
    <article className="ca-panel ca-count"><div className="ca-panel-title"><span><Library size={18}/>Экземпляров в коллекции</span><small>Приобретено</small></div><div className="ca-value">{stats.copiesCount} <small>шт.</small></div><p><b>{stats.editionsCount}</b> уникальных изданий</p><p className="ca-repeats"><b>{stats.duplicateCopiesCount}</b> повторов</p><div className="ca-donut" style={{background:stops.length ? `conic-gradient(${stops.join(',')})` : 'var(--border)'}} role="img" aria-label={stats.platforms.map(p=>`${p.platform}: ${p.copies}`).join(', ') || 'Нет экземпляров'}><span>{stats.platforms.length}<small>платформ</small></span></div><Legend stats={stats}/></article>
  </section>;
}
const months=['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'];
function MonthlyPanel({stats, kind}: {stats: CollectionStatsDto; kind: 'spent' | 'added'}) {
  const currentYear = new Date().getFullYear();
  const options = collectionYears(stats.years, currentYear);
  const [selected,setSelected] = useBrowseState<number | null>(`monthly:${kind}:year`, null);
  const year = selected !== null && options.includes(selected) ? selected : currentYear;
  const data = stats.years.find(y=>y.year===year)?.months ?? months.map((_,i)=>({month:i+1,spent:0,added:0}));
  const total = data.reduce((sum,m)=>sum+m[kind],0);
  const max = Math.max(1,...data.map(m=>m[kind]));
  const title = kind==='spent' ? 'Стоимость покупок' : 'Добавлено экземпляров';
  return <article className={`ca-panel ca-monthly ca-monthly--${kind}`}><div className="ca-panel-title"><span>{kind==='spent'?<Wallet size={18}/>:<Library size={18}/>}{title}</span><label className="ca-year-select"><select aria-label={`Год: ${title}`} value={year} onChange={e=>setSelected(Number(e.target.value))}>{options.map(y=><option key={y}>{y}</option>)}</select><ChevronDown size={14} aria-hidden="true"/></label></div><div className="ca-chart-total">{kind==='spent'?money(total):`${total} шт.`}<small>за {year} год</small></div><div className="ca-chart" role="group" aria-label={`${title} по месяцам за ${year} год`}>{data.map((m,i)=><div className="ca-column" tabIndex={0} key={m.month} title={`${months[i]}: ${kind==='spent'?money(m.spent):`${m.added} шт.`}`} aria-label={`${months[i]}: ${kind==='spent'?money(m.spent):`${m.added} шт.`}`}><span className="ca-bar-number">{kind==='spent'?new Intl.NumberFormat('ru-RU',{notation:'compact',maximumFractionDigits:1}).format(m.spent):m.added}</span><div className="ca-bar-track"><span style={{height:`${m[kind]/max*100}%`}}/></div><span className="ca-month">{months[i]}</span></div>)}</div><p>{kind==='spent'?'По дате покупки · ₽':'По дате добавления · шт. · UTC'}</p>{!total && <p>За выбранный год данных нет.</p>}</article>;
}
export function CollectionMonthlyCharts({stats}: {stats: CollectionStatsDto}) {
  return <><section className="ca-summary ca-charts" aria-label="Пополнения по месяцам"><MonthlyPanel stats={stats} kind="spent"/><MonthlyPanel stats={stats} kind="added"/></section><p className="ca-note">Стоимость приобретённых экземпляров: <b>{money(stats.totalSpent)}</b>. Без цены: {stats.unpricedCopiesCount}. Покупки без даты: {stats.undatedPurchasesCount} ({money(stats.undatedSpent)}) — в месячные суммы не включены.</p><p className="ca-note">Диаграммы построены по текущей приобретённой коллекции. Желаемые и удалённые экземпляры не учитываются. Это суммы покупок и добавлений за месяц, а не рыночная оценка или история изменения цены.</p></>;
}
