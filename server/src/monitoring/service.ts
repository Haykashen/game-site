import { mkdir, readFile, rename, statfs, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { ServerAlert, ServerBackup, ServerMonitoringDto, ServerSample } from '@discvault/shared';
import { evaluateAlerts, parseCpu, parseMemory, RequestMetrics } from './metrics.js';

const backupSchema = z.object({completedAt: z.string().datetime(), databaseBytes: z.number().nonnegative(), uploadsBytes: z.number().nonnegative(), requiredFreeBytes: z.number().positive()});
const sampleSchema = z.object({at: z.string().datetime(), intervalSeconds: z.number().positive(), cpuPercent: z.number().min(0).max(100).nullable(), memoryPercent: z.number().min(0).max(100).nullable(), memoryUsedBytes: z.number().nonnegative().nullable(), memoryTotalBytes: z.number().positive().nullable(), processMemoryBytes: z.number().nonnegative(), diskFreeBytes: z.number().nonnegative().nullable(), diskTotalBytes: z.number().positive().nullable(), databaseUp: z.boolean(), databaseMs: z.number().nonnegative().nullable(), requests: z.number().nonnegative(), errors5xx: z.number().nonnegative(), limited429: z.number().nonnegative(), p95Ms: z.number().nonnegative().nullable()});
const stateSchema = z.object({history: z.array(sampleSchema).max(10_080), alerts: z.array(z.object({code: z.string().max(80), level: z.enum(['warning', 'critical']), message: z.string().max(500), since: z.string().datetime(), resolvedAt: z.string().datetime().nullable()})).max(200)});

export class ServerMonitor {
  readonly requests = new RequestMetrics();
  readonly startedAt = new Date().toISOString();
  private history: ServerSample[] = [];
  private alerts: ServerAlert[] = [];
  private backup: ServerBackup | null = null;
  private previousCpu: ReturnType<typeof parseCpu> | null = null;
  private previousAt = Date.now();
  private timer: NodeJS.Timeout | null = null;
  private busy: Promise<void> | null = null;
  private storageHealthy = true;
  private stopped = false;
  constructor(private options: {enabled: boolean; directory: string; storagePath: string; revision: string | null; databaseProbe: () => Promise<unknown>; warn: (message: string) => void}) {}

  async start() {
    if (!this.options.enabled) return;
    try {
      await mkdir(this.options.directory, {recursive: true, mode: 0o700});
      try {
        const saved = stateSchema.parse(JSON.parse(await readFile(path.join(this.options.directory, 'history.json'), 'utf8')));
        const since = Date.now() - 7 * 86400_000;
        this.history = saved.history.filter(point => Date.parse(point.at) >= since);
        this.alerts = saved.alerts;
      } catch (error) {if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {this.storageHealthy = false; this.options.warn('Monitoring history could not be restored');}}
    } catch {this.storageHealthy = false; this.options.warn('Monitoring storage unavailable');}
    await this.sample();
    this.timer = setInterval(() => {void this.sample();}, 60_000);
    this.timer.unref();
  }
  async stop() {this.stopped = true; if (this.timer) clearInterval(this.timer); await this.busy;}
  private sample(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.busy) return this.busy;
    this.busy = this.collect().catch(() => {this.options.warn('Monitoring sample failed');}).finally(() => {this.busy = null;});
    return this.busy;
  }
  private async collect() {
    const now = new Date();
    let cpuPercent: number | null = null;
    let memory: ReturnType<typeof parseMemory> | null = null;
    let disk: Awaited<ReturnType<typeof statfs>> | null = null;
    let databaseUp = false, databaseMs: number | null = null;
    await Promise.all([
      readFile('/proc/stat', 'utf8').then(text => {
        const cpu = parseCpu(text);
        if (this.previousCpu && cpu.total > this.previousCpu.total) cpuPercent = Math.min(100, Math.max(0, 100 * (1 - (cpu.idle - this.previousCpu.idle) / (cpu.total - this.previousCpu.total))));
        this.previousCpu = cpu;
      }).catch(() => {}),
      readFile('/proc/meminfo', 'utf8').then(text => {memory = parseMemory(text);}).catch(() => {}),
      statfs(this.options.storagePath).then(value => {disk = value;}).catch(() => {}),
      (async () => {
        const start = performance.now();
        let timeout: NodeJS.Timeout | undefined;
        try {
          await Promise.race([this.options.databaseProbe(), new Promise((_, reject) => {timeout = setTimeout(() => reject(new Error('timeout')), 5000);})]);
          databaseUp = true; databaseMs = performance.now() - start;
        } catch {databaseUp = false;} finally {if (timeout) clearTimeout(timeout);}
      })(),
      readFile(path.join(this.options.directory, 'backup.json'), 'utf8').then(text => {this.backup = backupSchema.parse(JSON.parse(text));}).catch(() => {this.backup = null;}),
    ]);
    // Promise callbacks assign these values; assert their narrowed shape explicitly.
    const mem = memory as ReturnType<typeof parseMemory> | null;
    const fs = disk as Awaited<ReturnType<typeof statfs>> | null;
    const point: ServerSample = {at: now.toISOString(), intervalSeconds: Math.max(1, (now.getTime() - this.previousAt) / 1000), cpuPercent,
      memoryPercent: mem ? mem.used / mem.total * 100 : null, memoryUsedBytes: mem?.used ?? null, memoryTotalBytes: mem?.total ?? null,
      processMemoryBytes: process.memoryUsage().rss, diskFreeBytes: fs ? Number(fs.bavail) * Number(fs.bsize) : null, diskTotalBytes: fs ? Number(fs.blocks) * Number(fs.bsize) : null,
      databaseUp, databaseMs, ...this.requests.drain()};
    this.previousAt = now.getTime();
    this.history.push(point);
    this.history = this.history.filter(item => Date.parse(item.at) >= now.getTime() - 7 * 86400_000).slice(-10_080);
    this.alerts = evaluateAlerts(this.history, this.backup, this.storageHealthy, this.alerts, now);
    try {
      const target = path.join(this.options.directory, 'history.json');
      await writeFile(target + '.tmp', JSON.stringify({history: this.history, alerts: this.alerts}), {mode: 0o600});
      await rename(target + '.tmp', target);
      this.storageHealthy = true;
    } catch {this.storageHealthy = false; this.options.warn('Monitoring history could not be saved');}
    this.alerts = evaluateAlerts(this.history, this.backup, this.storageHealthy, this.alerts, now);
  }
  snapshot(hours = 24): ServerMonitoringDto {
    const since = Date.now() - hours * 3600_000;
    // At most 420 chart points; aggregate counts and retain extrema in each bucket.
    const filtered = this.history.filter(point => Date.parse(point.at) >= since);
    const size = Math.max(1, Math.ceil(filtered.length / 420));
    const history: ServerSample[] = [];
    const max = (values: (number | null)[]) => values.every(value => value === null) ? null : Math.max(...values.filter((value): value is number => value !== null));
    for (let i = 0; i < filtered.length; i += size) {
      const bucket = filtered.slice(i, i + size), last = bucket.at(-1)!;
      history.push({...last, intervalSeconds: bucket.reduce((sum, item) => sum + item.intervalSeconds, 0), requests: bucket.reduce((sum, item) => sum + item.requests, 0), errors5xx: bucket.reduce((sum, item) => sum + item.errors5xx, 0), limited429: bucket.reduce((sum, item) => sum + item.limited429, 0), cpuPercent: max(bucket.map(item => item.cpuPercent)), memoryPercent: max(bucket.map(item => item.memoryPercent)), p95Ms: max(bucket.map(item => item.p95Ms))});
    }
    const latest = this.history.at(-1) ?? null;
    const alerts = this.options.enabled && latest && Date.now() - Date.parse(latest.at) > 180_000
      ? [...this.alerts, {code: 'stale', level: 'critical' as const, message: 'Показатели не обновлялись более трёх минут.', since: latest.at, resolvedAt: null}]
      : this.alerts;
    return {enabled: this.options.enabled, generatedAt: new Date().toISOString(), startedAt: this.startedAt, revision: this.options.revision,
      intervalSeconds: 60, retentionDays: 7, latest, history, alerts,
      backup: this.backup, storageHealthy: this.storageHealthy, externalAlertsConfigured: false};
  }
}
