import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import type { CommunityFeedItem, CommunityFeedPage } from '@discvault/shared';
import { parse } from '../lib/validation.js';
import { badRequest } from '../errors.js';
import { userSelect, serializePublicUser } from '../lib/serializers.js';
import { showcaseInclude, publicCopyShare } from '../collection/showcase.js';

const querySchema = z.object({type: z.enum(['all','news','showcase']).default('all'), cursor: z.string().max(2000).optional()}).strict();
const cursorSchema = z.object({anchor: z.string().datetime(), at: z.string().datetime(), kind: z.enum(['news','showcase']), id: z.string().min(1).max(200), type: querySchema.shape.type}).strict().refine(value => Date.parse(value.at) <= Date.parse(value.anchor));
type Cursor = z.infer<typeof cursorSchema>;
const PAGE_SIZE = 20;

export function decodeFeedCursor(raw: string | undefined, type: string): Cursor | null {
  if (!raw) return null;
  try {
    const cursor = cursorSchema.parse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')));
    if (cursor.type !== type || Date.parse(cursor.anchor) > Date.now() + 60_000) throw new Error('Invalid snapshot');
    return cursor;
  } catch {throw badRequest('Ссылка на следующую страницу ленты недействительна. Обновите ленту.');}
}
/** Global order: newest time, then kind ascending, then id descending. */
export function compareFeedItems(left: Pick<CommunityFeedItem, 'at' | 'kind' | 'id'>, right: Pick<CommunityFeedItem, 'at' | 'kind' | 'id'>): number {
  // Keep the database's id order for ties within one kind (including its collation).
  return Date.parse(right.at) - Date.parse(left.at) || (left.kind === right.kind ? 0 : left.kind < right.kind ? -1 : 1);
}
export function feedCursorWhere(field: 'publishedAt' | 'createdAt', kind: 'news' | 'showcase', cursor: Cursor | null, anchor: Date) {
  return {AND: [{[field]: {lte: anchor}}, ...(cursor ? [{OR: [
    {[field]: {lt: new Date(cursor.at)}},
    ...(kind > cursor.kind ? [{[field]: new Date(cursor.at)}] : kind === cursor.kind ? [{[field]: new Date(cursor.at), id: {lt: cursor.id}}] : []),
  ]}] : [])]};
}

export function registerFeedRoutes(app: FastifyInstance) {
  app.get('/api/v1/community/feed', {preHandler: app.optionalAuth}, async (request, reply): Promise<CommunityFeedPage> => {
    const query = parse(querySchema, request.query);
    const cursor = decodeFeedCursor(query.cursor, query.type);
    const anchor = cursor ? new Date(cursor.anchor) : new Date();
    const newsWhere: Prisma.NewsPostWhereInput = {statusReference: {code: 'visible'}, author: {statusReference: {code: 'active'}}, ...feedCursorWhere('publishedAt', 'news', cursor, anchor)};
    const showcaseWhere: Prisma.CopyShareWhereInput = {copy: {user: {statusReference: {code: 'active'}}}, ...feedCursorWhere('createdAt', 'showcase', cursor, anchor)};
    // Both branches are bounded; merging never reads the entire catalogue/feed.
    const items = await app.prisma.$transaction(async tx => {
      const [news, shares] = await Promise.all([
        query.type === 'showcase' ? Promise.resolve([]) : tx.newsPost.findMany({where: newsWhere,
          select: {id: true, title: true, excerpt: true, category: true, publishedAt: true, gameId: true, tags: true, author: {select: userSelect}},
          orderBy: [{publishedAt: 'desc'}, {id: 'desc'}], take: PAGE_SIZE + 1}),
        query.type === 'news' ? Promise.resolve([]) : tx.copyShare.findMany({where: showcaseWhere,
          include: {...showcaseInclude, likes: {where: {userId: request.user?.id ?? '00000000-0000-0000-0000-000000000000'}, select: {userId: true}}},
          orderBy: [{createdAt: 'desc'}, {id: 'desc'}], take: PAGE_SIZE + 1}),
      ]);
      const merged: CommunityFeedItem[] = [
        ...news.map(post => ({kind: 'news' as const, id: post.id, at: post.publishedAt.toISOString(), post: {...post, publishedAt: post.publishedAt.toISOString(), author: serializePublicUser(post.author)}})),
        ...shares.map(post => ({kind: 'showcase' as const, id: post.id, at: post.createdAt.toISOString(), post: publicCopyShare(post, post.likes.length > 0)})),
      ];
      return merged.sort(compareFeedItems);
    }, {isolationLevel: 'RepeatableRead'});
    const page = items.slice(0, PAGE_SIZE), last = page.at(-1);
    reply.header('Cache-Control', 'private, no-store');
    return {items: page, nextCursor: items.length > PAGE_SIZE && last ? Buffer.from(JSON.stringify({anchor: anchor.toISOString(), at: last.at, kind: last.kind, id: last.id, type: query.type})).toString('base64url') : null};
  });
}
