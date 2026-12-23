import test from 'node:test';
import assert from 'node:assert/strict';
import { ReadCache, apiReadCache, readCacheTtl, requestFreshReads } from '../src/api/readCache.ts';
import { apiRequest } from '../src/api/client.ts';
import { routeNeedsFullCatalog } from '../src/lib/catalogRoutes.ts';

test('return navigation reuses responses; expiry and explicit reload fetch fresh data', async () => {
  let time = 0, calls = 0;
  const cache = new ReadCache(() => time);
  const load = async () => ({items: [++calls]});
  const first = await cache.read('page=1', 30, load);
  first.items.push(99);
  assert.deepEqual(await cache.read('page=1', 30, load), {items: [1]});
  await cache.read('page=2', 30, load);
  assert.equal(calls, 2);
  time = 31;
  await cache.read('page=1', 30, load);
  await cache.read('page=1', 30, load, undefined, true);
  assert.equal(calls, 4);
});

test('simultaneous consumers share one request; cancelling one leaves the other working', async () => {
  const cache = new ReadCache();
  let calls = 0;
  let release!: (value: string) => void;
  const load = async () => {calls++; return new Promise<string>(resolve => {release = resolve;});};
  const controller = new AbortController();
  const first = cache.read('same', 100, load, controller.signal);
  const second = cache.read('same', 100, load);
  await Promise.resolve();
  controller.abort();
  await assert.rejects(first, {name: 'AbortError'});
  release('result');
  assert.equal(await second, 'result');
  assert.equal(calls, 1);
});

test('account reset discards pending and saved responses; errors are retryable', async () => {
  const cache = new ReadCache();
  let release!: (value: string) => void;
  const old = cache.read('private', 100, async () => new Promise<string>(resolve => {release = resolve;}));
  await Promise.resolve();
  cache.clear();
  release('old account');
  await old;
  assert.equal(await cache.read('private', 100, async () => 'new account'), 'new account');
  await assert.rejects(cache.read('failure', 100, async () => {throw new Error('offline');}));
  assert.equal(await cache.read('failure', 100, async () => 'retry'), 'retry');
});

test('manual reload does not join an older request or let its late response replace fresh data', async () => {
  const cache = new ReadCache();
  let release!: (value: string) => void;
  const old = cache.read('item', 100, async () => new Promise<string>(resolve => {release = resolve;}));
  await Promise.resolve();
  assert.equal(await cache.read('item', 100, async () => 'fresh', undefined, true), 'fresh');
  release('old');
  await old;
  assert.equal(await cache.read('item', 100, async () => 'unexpected request'), 'fresh');
});

test('leaving a page cancels the underlying request when no other reader needs it', async () => {
  const cache = new ReadCache();
  const controller = new AbortController();
  let serverSignal!: AbortSignal;
  const request = cache.read('item', 100, async signal => {
    serverSignal = signal;
    return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), {once: true}));
  }, controller.signal);
  await Promise.resolve();
  controller.abort();
  await assert.rejects(request, {name: 'AbortError'});
  await Promise.resolve();
  assert.equal(serverSignal.aborted, true);
});

test('successful saves invalidate navigation data, heartbeat preserves it, manual reload bypasses it', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = (globalThis as any).window;
  (globalThis as any).window = new EventTarget();
  let reads = 0;
  globalThis.fetch = async (_path, options) => options?.method === 'POST'
    ? new Response(null, {status: 204}) : new Response(JSON.stringify({version: ++reads}));
  apiReadCache.clear();
  try {
    const url = '/api/v1/catalog/filters';
    await apiRequest(url); await apiRequest(url);
    assert.equal(reads, 1);
    await apiRequest('/api/v1/auth/heartbeat', {method: 'POST'});
    await apiRequest(url); assert.equal(reads, 1);
    await apiRequest('/api/v1/collection/copies', {method: 'POST'});
    await apiRequest(url); assert.equal(reads, 2);
    const controller = new AbortController();
    requestFreshReads(controller.signal);
    await apiRequest(url, {signal: controller.signal}); assert.equal(reads, 3);
    apiReadCache.clear();
    await apiRequest(url); assert.equal(reads, 4);
    assert.equal(readCacheTtl('/api/v1/chats/unread-count'), 0);
    assert.equal(readCacheTtl('/api/v1/auth/me'), 0);
    assert.equal(readCacheTtl('/api/v1/admin/users'), 0);
    assert.equal(readCacheTtl('/api/v1/market?page=1'), 5000);
  } finally {apiReadCache.clear(); globalThis.fetch = originalFetch; if (originalWindow === undefined) delete (globalThis as any).window; else (globalThis as any).window = originalWindow;}
});

test('account, chat, reference and statistics pages do not load the entire game catalogue', () => {
  for (const path of ['/games', '/collection', '/community/showcase', '/account', '/settings', '/chats', '/stats', '/admin/reference']) assert.equal(routeNeedsFullCatalog(path), false, path);
  for (const path of ['/listings/sales', '/auctions', '/news', '/discussions', '/collection/new', '/users/user-id', '/admin/market']) assert.equal(routeNeedsFullCatalog(path), true, path);
  assert.equal(routeNeedsFullCatalog('/collection/copy-id'), false);
  assert.equal(routeNeedsFullCatalog('/collection/copy-id', '?edit=1'), true);
});
