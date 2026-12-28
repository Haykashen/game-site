import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import { NotificationType, type PrismaClient } from '@prisma/client';
import { NOTIFICATION_DEFINITIONS, notificationTypeSchema } from '../shared/src/notifications.ts';
import { getNotificationPreferences, filterNotificationRecipients } from '../server/src/notifications/preferences.ts';
import { createNotifications } from '../server/src/notifications/events.ts';
import { AppError } from '../server/src/errors.ts';

test('all database notification types have metadata and appear even when a user has no saved row', async () => {
  assert.deepEqual(Object.keys(NOTIFICATION_DEFINITIONS).sort(), Object.values(NotificationType).sort());
  assert.deepEqual(notificationTypeSchema.options.slice().sort(), Object.keys(NOTIFICATION_DEFINITIONS).sort());
  const db = { notificationPreference: { findMany: async (query: any) => {
    assert.deepEqual(query.where, { userId: 'owner' });
    return [{ type: 'bid_placed', enabled: false }];
  } } } as unknown as PrismaClient;
  const result = await getNotificationPreferences(db, 'owner');
  assert.equal(result.items.length, notificationTypeSchema.options.length);
  assert.equal(result.items.find(item => item.type === 'bid_placed')?.enabled, false);
  assert.equal(result.items.find(item => item.type === 'deal_created')?.enabled, true);
});

test('delivery filters each recipient and type, preserves deduplication and avoids writes when all are disabled', async () => {
  const writes: any[] = [];
  const db = {
    notificationPreference: { findMany: async () => [{ userId: 'a', type: 'bid_placed', enabled: false }] },
    notification: { createMany: async (input: any) => { writes.push(input); } },
  } as unknown as PrismaClient;
  const input = { userId: 'a', type: 'bid_placed' as const, title: 'Ставка', message: 'Тест', dedupeKey: 'one' };
  await createNotifications(db, [input]);
  assert.equal(writes.length, 0);
  await createNotifications(db, [input, { ...input, userId: 'b', dedupeKey: 'two' }, { ...input, userId: 'b', dedupeKey: 'two' }, { ...input, type: 'deal_created', dedupeKey: 'three' }]);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].data.map((row: any) => [row.userId, row.type]), [['b', 'bid_placed'], ['a', 'deal_created']]);
  assert.equal(writes[0].skipDuplicates, true);
  assert.deepEqual(await filterNotificationRecipients(db, []), []);
});

test('preferences API rejects guests and invalid fields and always scopes writes to the authenticated user', async () => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost/discvault_ci';
  const { registerNotificationRoutes } = await import('../server/src/notifications/routes.ts');
  const app = Fastify();
  const writes: any[] = [];
  app.decorate('prisma', { notificationPreference: {
    findMany: async (query: any) => { assert.equal(query.where.userId, 'owner'); return []; },
    upsert: async (query: any) => { writes.push(query); return query.create; },
  } } as any);
  app.decorate('authenticate', async (request: any) => { request.user = request.headers['x-test-user'] ? { id: request.headers['x-test-user'] } : null; });
  app.setErrorHandler((error, _request, reply) => reply.code(error instanceof AppError ? error.statusCode : 500).send({ message: error.message }));
  registerNotificationRoutes(app);
  const url = '/api/v1/notifications/preferences';
  const headers = { 'x-test-user': 'owner' };
  try {
    assert.equal((await app.inject({ method: 'GET', url })).statusCode, 401);
    assert.equal((await app.inject({ method: 'PATCH', url, payload: { type: 'bid_placed', enabled: false } })).statusCode, 401);
    const list = await app.inject({ method: 'GET', url, headers });
    assert.equal(list.statusCode, 200);
    assert.equal(list.json().items.length, notificationTypeSchema.options.length);
    assert.equal(list.headers['cache-control'], 'private, no-store');
    for (const payload of [{ type: 'unknown', enabled: false }, { type: 'bid_placed', enabled: 'false' }, { type: 'bid_placed', enabled: false, userId: 'victim' }]) {
      assert.equal((await app.inject({ method: 'PATCH', url, headers, payload })).statusCode, 400);
    }
    assert.equal(writes.length, 0);
    const result = await app.inject({ method: 'PATCH', url, headers, payload: { type: 'bid_placed', enabled: false } });
    assert.equal(result.statusCode, 200);
    assert.deepEqual(result.json(), { type: 'bid_placed', enabled: false });
    assert.deepEqual(writes[0].where, { userId_type: { userId: 'owner', type: 'bid_placed' } });
    assert.deepEqual(writes[0].create, { userId: 'owner', type: 'bid_placed', enabled: false });
  } finally { await app.close(); }
});
