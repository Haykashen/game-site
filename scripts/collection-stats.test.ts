import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { calculateCollectionStats } from '../server/src/collection/stats.ts';
import { registerCollectionRoutes } from '../server/src/collection/routes.ts';
import { collectionYears } from '../src/lib/collectionYears.ts';

test('year choices include current year and unique acquired date years, including unpriced purchases', () => {
  const stats = calculateCollectionStats([copy('a',null,'2020-05-01'),copy('a',100,'2025-01-01')],editions);
  assert.deepEqual(collectionYears(stats.years,2026),[2026,2025,2020]);
  assert.deepEqual(collectionYears([{year:2025},{year:2026},{year:2025},{year:2027}],2026),[2027,2026,2025]);
  assert.deepEqual(collectionYears([],2026),[2026]);
});

const editions = [{id:'a',gameId:'game',platform:'PS5'},{id:'b',gameId:'game',platform:'PS3'}];
const copy = (editionId: string, price: number | null, purchaseDate: string | null, createdAt = '2026-01-01T00:00:00Z') => ({editionId,purchasePriceMinor:price,purchaseDate:purchaseDate ? new Date(purchaseDate) : null,createdAt:new Date(createdAt)});

test('collection totals count physical duplicates, zero prices and missing dates without losing kopecks', () => {
  const stats = calculateCollectionStats([copy('a',29,'2025-12-31'),copy('a',0,null),copy('b',null,null),copy('b',101,null,'2025-12-31T23:59:59Z')],editions);
  assert.equal(stats.copiesCount,4);
  assert.equal(stats.editionsCount,2);
  assert.equal(stats.gamesCount,1);
  assert.equal(stats.duplicateCopiesCount,2);
  assert.equal(stats.totalSpent,1.3);
  assert.equal(stats.pricedCopiesCount,3);
  assert.equal(stats.unpricedCopiesCount,1);
  assert.equal(stats.undatedPurchasesCount,2);
  assert.equal(stats.undatedSpent,1.01);
  assert.equal(stats.platforms.reduce((sum,p)=>sum+Math.round(p.totalSpent*100),0),130);
  const y2025=stats.years.find(y=>y.year===2025)!;
  const y2026=stats.years.find(y=>y.year===2026)!;
  assert.equal(y2025.months.length,12);
  assert.equal(y2025.months[11]?.spent,.29);
  assert.equal(y2025.months[11]?.added,1);
  assert.equal(y2026.months[0]?.added,3);
  assert.equal(y2026.months.reduce((sum,m)=>sum+m.spent,0),0);
});

test('empty collection has no artificial years, money, platforms or copies', () => {
  const stats = calculateCollectionStats([],[]);
  assert.equal(stats.totalSpent,0);
  assert.equal(stats.averagePrice,null);
  assert.deepEqual(stats.years,[]);
  assert.deepEqual(stats.platforms,[]);
  assert.equal(stats.copiesCount,0);
});

test('stats API requires authentication and scopes database reads to the owner and acquired status', async () => {
  const app = Fastify();
  const queries: unknown[]=[];
  app.decorate('prisma', {
    copy:{findMany:async (query: unknown)=>{queries.push(query);return [copy('a',12345,'2026-02-01')];}},
    edition:{findMany:async ()=>editions},
  });
  app.decorate('authenticate', async (request,reply) => {
    if (!request.headers.authorization) return reply.code(401).send({error:'Unauthorized'});
    request.user={id:request.headers.authorization} as typeof request.user;
  });
  registerCollectionRoutes(app);
  try {
    assert.equal((await app.inject('/api/v1/collection/stats')).statusCode,401);
    assert.equal(queries.length,0);
    for (const owner of ['owner-a','owner-b']) {
      const response=await app.inject({url:'/api/v1/collection/stats',headers:{authorization:owner}});
      assert.equal(response.statusCode,200,response.body);
      assert.equal(response.json().totalSpent,123.45);
      assert.deepEqual((queries.at(-1) as {where:unknown}).where,{userId:owner,collectionStatus:'acquired'});
    }
  } finally {await app.close();}
});
