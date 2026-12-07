import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { PrismaClient } from '@prisma/client';
import { registerFeedRoutes } from '../server/src/feed/routes.ts';
import { registerShowcaseRoutes } from '../server/src/collection/showcase.ts';
import { AppError } from '../server/src/errors.ts';
const isolated = process.env.CI === 'true' && (process.env.DATABASE_URL ?? '').includes('/discvault_ci');

test('unified feed paginates equal timestamps without loss, respects visibility and keeps private collection fields out', {skip: !isolated ? 'Requires isolated discvault_ci database.' : false}, async () => {
  const db = new PrismaClient(), app = Fastify();
  const owner = randomUUID(), banned = randomUUID(), reader = randomUUID(), gameId = `feed-${randomUUID()}`, editionId = randomUUID();
  const createdNews: string[] = [], createdShares: string[] = [];
  const time = new Date(Date.now() - 3600_000);
  app.decorate('prisma', db);
  const auth = async (request: any) => {request.user = request.headers['x-user'] ? {id: request.headers['x-user']} : null;};
  app.decorate('optionalAuth', auth); app.decorate('authenticate', auth);
  app.setErrorHandler((error, _request, reply) => reply.code(error instanceof AppError ? error.statusCode : 500).send({message:error.message}));
  registerFeedRoutes(app); registerShowcaseRoutes(app);
  const codeId = async (entity: 'NewsPost' | 'User', code: string) => (await db.status.findUniqueOrThrow({where:{entity_code:{entity,code}}})).id;
  try {
    for (const id of [owner,banned,reader]) await db.user.create({data:{id,email:`${id}@private.invalid`,displayName:'Feed author'}});
    await db.user.update({where:{id:banned},data:{statusId:await codeId('User','suspended')}});
    await db.game.create({data:{id:gameId,title:'Feed game',publisher:'',description:''}});
    await db.edition.create({data:{id:editionId,gameId,name:'Standard',platform:'PS5',media:'Disc',contents:[],coverImages:[]}});
    for (let i=0;i<25;i++) {
      const news = await db.newsPost.create({data:{authorId:owner,gameId,title:`Public news ${i}`,excerpt:'Public excerpt',body:'PRIVATE FULL BODY',category:'community',tags:[],statusId:await codeId('NewsPost','visible'),publishedAt:time}});
      createdNews.push(news.id);
      const copy = await db.copy.create({data:{userId:owner,editionId,condition:'9',completeness:'CIB',purchasePriceMinor:12345,notes:'PRIVATE PURCHASE NOTES'}});
      const share = await db.copyShare.create({data:{copyId:copy.id,caption:'Public caption',photos:['https://example.com/public.jpg'],condition:'9',completeness:'CIB',region:'EUR',createdAt:time}});
      createdShares.push(share.id);
    }
    await db.copyShareLike.create({data:{shareId:createdShares[0]!,userId:reader}});
    await db.newsPost.createMany({data:[
      {authorId:owner,title:'PRIVATE DRAFT',excerpt:'private',body:'private',category:'community',tags:[],statusId:await codeId('NewsPost','draft')},
      {authorId:banned,title:'BANNED NEWS',excerpt:'private',body:'private',category:'community',tags:[],statusId:await codeId('NewsPost','visible')},
      {authorId:owner,title:'FUTURE NEWS',excerpt:'future',body:'future',category:'community',tags:[],statusId:await codeId('NewsPost','visible'),publishedAt:new Date('2099-01-01')},
    ]});
    const blockedCopy = await db.copy.create({data:{userId:banned,editionId,condition:'8',completeness:'CIB'}});
    const blockedShare = await db.copyShare.create({data:{copyId:blockedCopy.id,caption:'BANNED SHARE',photos:[],condition:'8',completeness:'CIB',region:'EUR'}});
    const first = await app.inject('/api/v1/community/feed?type=all');
    assert.equal(first.statusCode,200,first.body); assert.equal(first.headers['cache-control'],'private, no-store');
    assert.equal(first.json().items.length,20);
    const seen: any[] = [...first.json().items]; let cursor = first.json().nextCursor;
    const added = await db.newsPost.create({data:{authorId:owner,title:'AFTER SNAPSHOT',excerpt:'new',body:'new',category:'community',tags:[],statusId:await codeId('NewsPost','visible'),publishedAt:new Date(Date.now()+1000)}});
    let pages = 1;
    while(cursor) {
      const response = await app.inject('/api/v1/community/feed?type=all&cursor='+encodeURIComponent(cursor));
      assert.equal(response.statusCode,200,response.body); seen.push(...response.json().items); cursor=response.json().nextCursor;
      assert.ok(++pages<10);
    }
    assert.equal(seen.length,50); assert.equal(new Set(seen.map(post=>`${post.kind}:${post.id}`)).size,50);
    assert.deepEqual(new Set(seen.filter(post=>post.kind==='news').map(post=>post.id)),new Set(createdNews));
    assert.deepEqual(new Set(seen.filter(post=>post.kind==='showcase').map(post=>post.id)),new Set(createdShares));
    assert.ok(!seen.some(post=>post.id===added.id));
    const text=JSON.stringify(seen); for(const secret of ['PRIVATE','BANNED','FUTURE','private.invalid','purchasePrice','notes']) assert.ok(!text.includes(secret),secret);
    const onlyNews = await app.inject('/api/v1/community/feed?type=news'); assert.ok(onlyNews.json().items.every((item:any)=>item.kind==='news'));
    assert.equal((await app.inject('/api/v1/community/feed?type=news&cursor='+encodeURIComponent(first.json().nextCursor))).statusCode,400);
    const guest = await app.inject('/api/v1/community/showcase/'+createdShares[0]); assert.equal(guest.json().likedByMe,false);
    const own = await app.inject({url:'/api/v1/community/showcase/'+createdShares[0],headers:{'x-user':reader}}); assert.equal(own.json().likedByMe,true);
    assert.equal((await app.inject('/api/v1/community/showcase/'+blockedShare.id)).statusCode,404);
    await db.copyShare.delete({where:{id:createdShares[0]}});
    assert.equal((await app.inject('/api/v1/community/showcase/'+createdShares[0])).statusCode,404);
  } finally {
    await db.newsPost.deleteMany({where:{authorId:{in:[owner,banned]}}});
    await db.copy.deleteMany({where:{userId:{in:[owner,banned]}}});
    await db.edition.deleteMany({where:{id:editionId}}); await db.game.deleteMany({where:{id:gameId}});
    await db.user.deleteMany({where:{id:{in:[owner,banned,reader]}}});
    await app.close(); await db.$disconnect();
  }
});
