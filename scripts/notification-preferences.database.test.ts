import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { createNotifications } from '../server/src/notifications/events.ts';
import { notificationTypeSchema } from '../shared/src/notifications.ts';

const isolated = process.env.CI === 'true' && (process.env.DATABASE_URL ?? '').includes('/discvault_ci');
test('real preferences persist per user, govern transactional delivery, keep history and cascade on account deletion', { skip: !isolated ? 'Requires isolated discvault_ci database.' : false }, async () => {
  process.env.MONITORING_ENABLED = 'false';
  process.env.S3_ENDPOINT = ''; process.env.S3_BUCKET = '';
  const { buildApp } = await import('../server/src/app.ts');
  const app = await buildApp();
  const users: { id: string; cookie: string }[] = [];
  const url = '/api/v1/notifications/preferences';
  try {
    assert.equal((await app.inject({ method: 'GET', url })).statusCode, 401);
    for (const name of ['Настройки A', 'Настройки B']) {
      const response = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { email: `${randomUUID()}@test.invalid`, password: 'LocalTest123!', displayName: name } });
      assert.equal(response.statusCode, 201, response.body);
      users.push({ id: response.json().user.id, cookie: response.cookies.map(cookie => `${cookie.name}=${cookie.value}`).join('; ') });
    }
    const [a, b] = users as [typeof users[number], typeof users[number]];
    const read = (user: typeof a) => app.inject({ method: 'GET', url, headers: { cookie: user.cookie } });
    const update = (user: typeof a, enabled: boolean) => app.inject({ method: 'PATCH', url, headers: { cookie: user.cookie }, payload: { type: 'bid_placed', enabled } });
    const defaults = (await read(a)).json();
    assert.equal(defaults.items.length, notificationTypeSchema.options.length);
    assert.ok(defaults.items.every((item: any) => item.enabled));
    assert.equal(await app.prisma.notificationPreference.count({ where: { userId: a.id } }), 0);
    const row = { userId: a.id, type: 'bid_placed' as const, title: 'Ставка', message: 'Проверка', dedupeKey: randomUUID() };
    await createNotifications(app.prisma, [row]);
    assert.equal((await update(a, false)).statusCode, 200);
    assert.equal((await update(a, false)).statusCode, 200);
    assert.equal(await app.prisma.notificationPreference.count({ where: { userId: a.id } }), 1);
    assert.equal((await read(a)).json().items.find((item: any) => item.type === 'bid_placed').enabled, false);
    assert.equal((await read(b)).json().items.find((item: any) => item.type === 'bid_placed').enabled, true);
    // A separate client observes the persisted preference, not process-local state.
    const independent = new PrismaClient();
    try { assert.equal((await independent.notificationPreference.findUniqueOrThrow({ where: { userId_type: { userId: a.id, type: 'bid_placed' } } })).enabled, false); }
    finally { await independent.$disconnect(); }
    await app.prisma.$transaction(async tx => {
      await createNotifications(tx, [
        { ...row, dedupeKey: randomUUID() },
        { ...row, userId: b.id, dedupeKey: randomUUID() },
        { ...row, type: 'deal_created', dedupeKey: randomUUID() },
      ]);
    });
    assert.equal(await app.prisma.notification.count({ where: { userId: a.id, type: 'bid_placed' } }), 1, 'Disabling retains history and suppresses new events');
    assert.equal(await app.prisma.notification.count({ where: { userId: a.id, type: 'deal_created' } }), 1);
    assert.equal(await app.prisma.notification.count({ where: { userId: b.id, type: 'bid_placed' } }), 1);
    assert.equal((await update(a, true)).statusCode, 200);
    const enabledRow = { ...row, dedupeKey: randomUUID() };
    await createNotifications(app.prisma, [enabledRow]);
    await createNotifications(app.prisma, [enabledRow]);
    assert.equal(await app.prisma.notification.count({ where: { userId: a.id, type: 'bid_placed' } }), 2);
    // Simulates a newly registered type with no saved preference for this user.
    assert.equal((await read(a)).json().items.find((item: any) => item.type === 'deal_cancelled').enabled, true);
    await app.prisma.user.delete({ where: { id: a.id } });
    assert.equal(await app.prisma.notificationPreference.count({ where: { userId: a.id } }), 0);
  } finally {
    await app.prisma.user.deleteMany({ where: { id: { in: users.map(user => user.id) } } });
    await app.close();
  }
});
