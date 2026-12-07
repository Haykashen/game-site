import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Fastify from 'fastify';
import { evaluateAlerts, parseCpu, parseMemory, RequestMetrics } from '../server/src/monitoring/metrics.ts';
import { ServerMonitor } from '../server/src/monitoring/service.ts';
import { registerServerMonitoringRoutes } from '../server/src/monitoring/routes.ts';
import { AppError } from '../server/src/errors.ts';
import type { ServerSample } from '@discvault/shared';

const now = new Date('2026-12-07T10:00:00Z');
const backup = {completedAt: now.toISOString(), databaseBytes: 123, uploadsBytes: 456, requiredFreeBytes: 2 * 1024 ** 3};
const point = (changes: Partial<ServerSample> = {}): ServerSample => ({at: now.toISOString(), intervalSeconds: 60, cpuPercent: 10, memoryPercent: 30, memoryUsedBytes: 3, memoryTotalBytes: 10, processMemoryBytes: 1, diskFreeBytes: 8 * 1024 ** 3, diskTotalBytes: 30 * 1024 ** 3, databaseUp: true, databaseMs: 5, requests: 100, errors5xx: 0, limited429: 0, p95Ms: 10, ...changes});

test('Linux CPU excludes double-counted guest times; memory uses available RAM', () => {
  assert.deepEqual(parseCpu('cpu  100 20 30 400 50 6 7 8 9 10\ncpu0 1 2'), {total: 621, idle: 450});
  assert.deepEqual(parseMemory('MemTotal: 1000 kB\nMemFree: 1 kB\nMemAvailable: 600 kB'), {total: 1024000, used: 409600});
  assert.throws(() => parseMemory('MemTotal: 0 kB'));
  assert.throws(() => parseCpu('invalid'));
});

test('request metrics count errors separately and calculate p95 without saving requests', () => {
  const metrics = new RequestMetrics();
  for (let i = 1; i <= 100; i++) metrics.record(i === 1 ? 500 : i === 2 ? 429 : 200, i);
  assert.deepEqual(metrics.drain(), {requests: 100, errors5xx: 1, limited429: 1, p95Ms: 95});
  assert.deepEqual(metrics.drain(), {requests: 0, errors5xx: 0, limited429: 0, p95Ms: null});
});

test('short spikes do not trigger sustained alerts; recovery resolves once and recurrence starts a new event', () => {
  const bad = point({databaseUp: false, cpuPercent: 95, memoryPercent: 95});
  assert.deepEqual(evaluateAlerts([bad], backup, true, [], now), []);
  const history = [-120_000, -60_000, 0].map(offset => ({...bad, at: new Date(+now + offset).toISOString()}));
  const active = evaluateAlerts(history, backup, true, [], now);
  assert.deepEqual(active.map(alert => alert.code).sort(), ['cpu', 'database', 'memory']);
  assert.equal(evaluateAlerts(history, backup, true, active, now).length, 3);
  const resolved = evaluateAlerts([point()], backup, true, active, now);
  assert.ok(resolved.every(alert => alert.resolvedAt === now.toISOString()));
  assert.equal(evaluateAlerts(history, backup, true, resolved, now).length, 6);
  assert.equal(evaluateAlerts(history.map(item => ({...item, at: '2026-12-01T10:00:00Z'})), backup, true, [], now).length, 0);
});

test('disk reserve, old/unknown backups, storage failure, 429 and 5xx generate explicit warnings', () => {
  const alerts = evaluateAlerts([point({diskFreeBytes: 1024 ** 3, errors5xx: 5, limited429: 10})], {...backup, completedAt: '2026-12-01T10:00:00Z'}, false, [], now);
  assert.deepEqual(alerts.map(alert => alert.code).sort(), ['backup-old', 'disk', 'http-429', 'http-5xx', 'monitor-storage']);
  assert.equal(alerts.find(alert => alert.code === 'disk')?.level, 'critical');
  const unknown = evaluateAlerts([point({diskFreeBytes: null})], null, true, [], now);
  assert.deepEqual(unknown.map(alert => alert.code).sort(), ['backup-unknown', 'disk-missing']);
});

test('monitoring API is admin-only and validates periods without leaking internal state', async () => {
  const app = Fastify();
  let snapshots = 0;
  app.decorate('authenticate', async (request: any) => {request.user = request.headers['x-role'] ? {id: 'test', role: request.headers['x-role']} : null;});
  app.setErrorHandler((error, _request, reply) => reply.code(error instanceof AppError ? error.statusCode : 500).send({message: error.message}));
  registerServerMonitoringRoutes(app, {snapshot: (hours: number) => {snapshots++; return {hours, alerts: [{resolvedAt: null}, {resolvedAt: 'today'}]};}} as any);
  try {
    for (const url of ['/api/v1/admin/server', '/api/v1/admin/server/alerts-count']) {
      assert.equal((await app.inject(url)).statusCode, 401);
      for (const role of ['user', 'moderator']) assert.equal((await app.inject({url, headers: {'x-role': role}})).statusCode, 403);
    }
    assert.equal(snapshots, 0);
    const result = await app.inject({url: '/api/v1/admin/server?period=7d', headers: {'x-role': 'admin'}});
    assert.equal(result.statusCode, 200); assert.equal(result.json().hours, 168);
    assert.equal(result.headers['cache-control'], 'no-store');
    assert.equal((await app.inject({url: '/api/v1/admin/server?period=forever', headers: {'x-role': 'admin'}})).statusCode, 400);
    assert.deepEqual((await app.inject({url: '/api/v1/admin/server/alerts-count', headers: {'x-role': 'admin'}})).json(), {count: 1});
  } finally {await app.close();}
});

test('history persists across restarts without DB access and contains only validated metrics', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'discvault-monitor-'));
  const warnings: string[] = [];
  const options = {enabled: true, directory, storagePath: directory, revision: 'a'.repeat(40), databaseProbe: async () => {throw new Error('secret DB connection string');}, warn: (message: string) => warnings.push(message)};
  let monitor = new ServerMonitor(options);
  try {
    await writeFile(path.join(directory, 'backup.json'), JSON.stringify(backup));
    monitor.requests.record(500, 300);
    await monitor.start(); await monitor.stop();
    assert.equal(monitor.snapshot().latest?.databaseUp, false);
    assert.equal(monitor.snapshot().latest?.errors5xx, 1);
    const saved = await readFile(path.join(directory, 'history.json'), 'utf8');
    assert.ok(!saved.includes('secret')); assert.ok(!saved.includes('databaseProbe'));
    monitor = new ServerMonitor({...options, databaseProbe: async () => 1});
    await monitor.start(); await monitor.stop();
    assert.equal(monitor.snapshot().history.length, 2);
    assert.equal(monitor.snapshot().latest?.databaseUp, true);
    assert.equal(monitor.snapshot().backup?.databaseBytes, 123);
    assert.equal(warnings.length, 0);
  } finally {await monitor.stop(); await rm(directory, {recursive: true, force: true});}
});

test('unwritable monitoring storage is reported without stopping the application', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'discvault-monitor-'));
  const file = path.join(directory, 'not-a-directory');
  await writeFile(file, 'blocked');
  const monitor = new ServerMonitor({enabled: true, directory: file, storagePath: directory, revision: null, databaseProbe: async () => 1, warn: () => {}});
  try {
    await monitor.start(); await monitor.stop();
    const data = monitor.snapshot();
    assert.equal(data.storageHealthy, false);
    assert.ok(data.alerts.some(alert => alert.code === 'monitor-storage' && !alert.resolvedAt));
  } finally {await monitor.stop(); await rm(directory, {recursive: true, force: true});}
});

test('week charts have bounded payloads and preserve error counts when aggregating', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'discvault-monitor-'));
  const points = Array.from({length: 1000}, (_, index) => point({at: new Date(Date.now() - (1000 - index) * 60_000).toISOString(), requests: 60, errors5xx: 2, intervalSeconds: 60}));
  const monitor = new ServerMonitor({enabled: true, directory, storagePath: directory, revision: null, databaseProbe: async () => 1, warn: () => {}});
  try {
    await writeFile(path.join(directory, 'history.json'), JSON.stringify({history: points, alerts: []}));
    await monitor.start(); await monitor.stop();
    const report = monitor.snapshot(168);
    assert.ok(report.history.length <= 420);
    assert.equal(report.history.reduce((total, item) => total + item.requests, 0), 60_000);
    assert.equal(report.history.reduce((total, item) => total + item.errors5xx, 0), 2000);
    assert.equal(report.latest?.requests, 0);
  } finally {await monitor.stop(); await rm(directory, {recursive: true, force: true});}
});

test('disabled local monitoring neither probes the database nor writes files', async () => {
  let probes = 0;
  const monitor = new ServerMonitor({enabled: false, directory: '/unavailable/monitoring', storagePath: '/unavailable', revision: null, databaseProbe: async () => {probes++;}, warn: () => {}});
  await monitor.start(); await monitor.stop();
  assert.equal(probes, 0);
  assert.equal(monitor.snapshot().enabled, false);
  assert.deepEqual(monitor.snapshot().history, []);
});
