import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { navigationRateLimits } from '../server/src/lib/rateLimits.ts';

test('photos, pages, reads and writes have independent budgets; strict route limits survive', async () => {
  const app = Fastify();
  await app.register(rateLimit, navigationRateLimits);
  for (const url of ['/uploads/photo.jpg', '/api/items', '/api/other', '/games']) {
    app.get(url, async () => ({ok: true}));
  }
  app.post('/api/items', async () => ({ok: true}));
  app.post('/api/login', {config: {rateLimit: {max: 2, timeWindow: '15 minutes'}}}, async () => ({ok: true}));
  try {
    for (let i = 0; i < 601; i++) assert.equal((await app.inject('/uploads/photo.jpg')).statusCode, 200);
    assert.equal((await app.inject('/api/items')).headers['x-ratelimit-remaining'], '599');
    for (let i = 0; i < 599; i++) assert.equal((await app.inject('/api/items')).statusCode, 200);
    const blocked = await app.inject('/api/other');
    assert.equal(blocked.statusCode, 429);
    assert.ok(Number(blocked.headers['retry-after']) > 0);
    assert.equal((await app.inject('/games')).statusCode, 200);
    for (let i = 0; i < 60; i++) assert.equal((await app.inject({method: 'POST', url: '/api/items'})).statusCode, 200);
    assert.equal((await app.inject({method: 'POST', url: '/api/items'})).statusCode, 429);
    for (let i = 0; i < 2; i++) assert.equal((await app.inject({method: 'POST', url: '/api/login'})).statusCode, 200);
    assert.equal((await app.inject({method: 'POST', url: '/api/login'})).statusCode, 429);
    assert.equal((await app.inject('/uploads/photo.jpg')).statusCode, 200);
  } finally { await app.close(); }
});
