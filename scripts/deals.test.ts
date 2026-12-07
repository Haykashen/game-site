import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { AppError } from '../server/src/errors.ts';
import { dealStatusUpdateSchema } from '../shared/src/deals.ts';

test('only the buyer can complete a pending deal; cancellation needs a reason and strangers cannot read it', async () => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/discvault_ci';
  const {registerDealRoutes} = await import('../server/src/deals/routes.ts');
  const app = Fastify();
  let writes = 0;
  app.decorate('prisma', {deal: {findUnique: async () => ({id: 'deal', buyerId: 'buyer', sellerId: 'seller', statusReference: {code: 'pending'}})}, $transaction: async () => {writes++; throw new Error('Unexpected write');}} as any);
  app.decorate('authenticate', async (request: any) => {request.user = request.headers['x-user'] ? {id: request.headers['x-user']} : null;});
  app.setErrorHandler((error, _request, reply) => reply.code(error instanceof AppError ? error.statusCode : 500).send({message: error.message}));
  registerDealRoutes(app);
  try {
    const call = (user: string, method: 'GET' | 'PATCH', payload?: unknown) => app.inject({method, url: '/api/v1/deals/deal' + (method === 'PATCH' ? '/status' : ''), headers: user ? {'x-user': user} : {}, ...(payload ? {payload} : {})});
    assert.equal((await call('', 'PATCH', {status: 'completed'})).statusCode, 401);
    assert.equal((await call('seller', 'PATCH', {status: 'completed'})).statusCode, 403);
    assert.equal((await call('stranger', 'PATCH', {status: 'completed'})).statusCode, 403);
    assert.equal((await call('stranger', 'GET')).statusCode, 403);
    assert.equal((await call('buyer', 'PATCH', {status: 'cancelled'})).statusCode, 400);
    assert.equal(writes, 0);
    assert.equal(dealStatusUpdateSchema.safeParse({status: 'cancelled', reason: '   '}).success, false);
    assert.equal(dealStatusUpdateSchema.safeParse({status: 'cancelled', reason: 'Передумали'}).success, true);
  } finally {await app.close();}
});
