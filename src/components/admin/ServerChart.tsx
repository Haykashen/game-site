import type { ServerSample } from '@discvault/shared';

export interface ServerChartSeries {label: string; color: string; value: (point: ServerSample) => number | null}
export function ServerChart({title, points, series, unit, maximum}: {title: string; points: ServerSample[]; series: ServerChartSeries[]; unit: string; maximum?: number}) {
  const values = points.flatMap(point => series.map(item => item.value(point))).filter((value): value is number => value !== null);
  const max = maximum ?? Math.max(1, ...values);
  const timestamp = (at: string) => new Date(at).toLocaleString('ru-RU', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
  const start = points[0] ? Date.parse(points[0].at) : 0;
  const duration = Math.max(1, (points.at(-1) ? Date.parse(points.at(-1)!.at) : 0) - start);
  const x = (index: number) => 40 + (Date.parse(points[index]!.at) - start) / duration * 540;
  const y = (value: number) => 154 - Math.min(1, value / max) * 130;
  return <section className="server-chart panel"><h3>{title}</h3><div className="server-chart__legend">{series.map(item => <span key={item.label}><i style={{background: item.color}} />{item.label}</span>)}</div>
    {points.length < 2 || !values.length ? <p className="server-chart__empty">Накапливаем данные. График появится после двух измерений.</p> : <>
      <svg viewBox="0 0 600 190" role="img" aria-label={`${title}. Период: ${timestamp(points[0]!.at)} — ${timestamp(points.at(-1)!.at)}. Максимум шкалы: ${max.toLocaleString('ru-RU', {maximumFractionDigits: 1})} ${unit}.`}>
        {[0, .5, 1].map(fraction => <g key={fraction}><line x1="40" x2="580" y1={y(max * fraction)} y2={y(max * fraction)} className="server-chart__grid" /><text x="3" y={y(max * fraction) - 5}>{(max * fraction).toLocaleString('ru-RU', {maximumFractionDigits: 1})}</text></g>)}
        {series.map(item => {
          const segments: string[] = []; let segment = '';
          points.forEach((point, index) => {
            const value = item.value(point);
            const gap = index > 0 && Date.parse(point.at) - Date.parse(points[index - 1]!.at) > Math.max(180, point.intervalSeconds * 2) * 1000;
            if (value === null || gap) {if (segment) segments.push(segment); segment = '';}
            if (value !== null) segment += `${segment ? ' L' : 'M'}${x(index)},${y(value)}`;
          });
          if (segment) segments.push(segment);
          return <g key={item.label}>{segments.map((d, index) => <path key={index} d={d} fill="none" stroke={item.color} strokeWidth="2.5" />)}{points.map((point, index) => {
            const value = item.value(point);
            return value === null ? null : <circle key={point.at} cx={x(index)} cy={y(value)} r="3" fill={item.color}><title>{timestamp(point.at)} · {item.label}: {value.toLocaleString('ru-RU', {maximumFractionDigits: 1})} {unit}</title></circle>;
          })}</g>;
        })}
        <text x="40" y="180">{timestamp(points[0]!.at)}</text><text x="580" y="180" textAnchor="end">{timestamp(points.at(-1)!.at)}</text>
      </svg><details><summary>Посмотреть значения таблицей</summary><div className="server-chart__table"><table><thead><tr><th>Время</th>{series.map(item => <th key={item.label}>{item.label}, {unit}</th>)}</tr></thead><tbody>{points.map(point => <tr key={point.at}><td>{timestamp(point.at)}</td>{series.map(item => <td key={item.label}>{item.value(point)?.toLocaleString('ru-RU', {maximumFractionDigits: 1}) ?? '—'}</td>)}</tr>)}</tbody></table></div></details>
    </>}
  </section>;
}
