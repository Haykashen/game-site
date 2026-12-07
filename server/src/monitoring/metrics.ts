import type { ServerAlert, ServerBackup, ServerSample } from '@discvault/shared';

export function parseCpu(text: string): {total: number; idle: number} {
  const values = text.split('\n')[0]!.trim().split(/\s+/).slice(1, 9).map(Number);
  if (values.length < 4 || values.some(value => !Number.isFinite(value))) throw new Error('Invalid CPU counters');
  return {total: values.reduce((a, b) => a + b, 0), idle: values[3]! + (values[4] ?? 0)};
}
export function parseMemory(text: string): {used: number; total: number} {
  const read = (key: string) => Number(new RegExp(`^${key}:\\s+(\\d+)`, 'm').exec(text)?.[1]) * 1024;
  const total = read('MemTotal'), available = read('MemAvailable');
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(available) || available > total) throw new Error('Invalid memory counters');
  return {total, used: total - available};
}

/** Fixed memory reservoir: no URLs, user identifiers, bodies or credentials. */
export class RequestMetrics {
  private count = 0;
  private errors = 0;
  private limited = 0;
  private durations: number[] = [];
  record(status: number, milliseconds: number) {
    this.count++;
    if (status >= 500) this.errors++;
    if (status === 429) this.limited++;
    const duration = Math.max(0, milliseconds);
    if (this.durations.length < 10_000) this.durations.push(duration);
    else {
      const index = Math.floor(Math.random() * this.count);
      if (index < this.durations.length) this.durations[index] = duration;
    }
  }
  drain() {
    this.durations.sort((a, b) => a - b);
    const result = {requests: this.count, errors5xx: this.errors, limited429: this.limited,
      p95Ms: this.durations.length ? this.durations[Math.ceil(this.durations.length * .95) - 1]! : null};
    this.count = this.errors = this.limited = 0;
    this.durations = [];
    return result;
  }
}

export function evaluateAlerts(history: ServerSample[], backup: ServerBackup | null, storageHealthy: boolean, existing: ServerAlert[], now: Date): ServerAlert[] {
  const latest = history.at(-1);
  const active = new Map<string, {level: ServerAlert['level']; message: string}>();
  const put = (code: string, level: ServerAlert['level'], message: string) => active.set(code, {level, message});
  // Require three consecutive minute samples, not three stale samples from yesterday.
  const recent = history.slice(-3);
  const sustained = (predicate: (point: ServerSample) => boolean) => recent.length === 3
    && now.getTime() - Date.parse(recent[0]!.at) <= 210_000
    && recent.every(predicate);
  if (latest) {
    if (sustained(point => !point.databaseUp)) put('database', 'critical', 'База данных недоступна три проверки подряд.');
    if (sustained(point => point.cpuPercent !== null && point.cpuPercent >= 90)) put('cpu', 'warning', 'Загрузка CPU держится выше 90% три проверки подряд.');
    if (sustained(point => point.memoryPercent !== null && point.memoryPercent >= 90)) put('memory', 'warning', 'Использование памяти выше 90% три проверки подряд.');
    if (latest.diskFreeBytes !== null && latest.diskTotalBytes !== null) {
      const ratio = latest.diskFreeBytes / latest.diskTotalBytes;
      const reserve = backup?.requiredFreeBytes ?? 2 * 1024 ** 3;
      if (ratio < .1 || latest.diskFreeBytes < reserve) put('disk', 'critical', 'Мало места на диске хранилища: свободное место ниже 10% или запаса для публикации.');
      else if (ratio < .2 || latest.diskFreeBytes < reserve * 1.5) put('disk', 'warning', 'Свободное место приближается к запасу для публикации.');
    } else put('disk-missing', 'warning', 'Не удалось получить сведения о диске хранилища.');
    if (sustained(point => point.cpuPercent === null || point.memoryPercent === null)) put('resources-missing', 'warning', 'Часть показателей системы недоступна три проверки подряд.');
    if (latest.errors5xx >= 5 && latest.errors5xx / Math.max(1, latest.requests) >= .05) put('http-5xx', 'critical', 'Ошибки 5xx: не менее пяти и 5% запросов за интервал.');
    if (latest.limited429 >= 10) put('http-429', 'warning', 'За интервал получено не менее десяти ответов 429.');
  }
  if (!backup) put('backup-unknown', 'warning', 'Нет подтверждённых сведений о последней резервной копии.');
  else if (now.getTime() - Date.parse(backup.completedAt) > 48 * 3600_000) put('backup-old', 'warning', 'Последняя подтверждённая резервная копия старше 48 часов.');
  if (!storageHealthy) put('monitor-storage', 'critical', 'Не удалось сохранить историю наблюдения на диск.');
  const result = existing.map(alert => !alert.resolvedAt && !active.has(alert.code) ? {...alert, resolvedAt: now.toISOString()} : alert);
  for (const [code, value] of active) {
    const index = result.findIndex(alert => alert.code === code && !alert.resolvedAt);
    if (index >= 0) result[index] = {...result[index]!, ...value};
    else result.push({code, ...value, since: now.toISOString(), resolvedAt: null});
  }
  return result.filter(alert => !alert.resolvedAt || Date.parse(alert.resolvedAt) > now.getTime() - 7 * 86400_000).slice(-200);
}
