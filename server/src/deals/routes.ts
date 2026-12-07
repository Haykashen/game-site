import { moderationStatus, statusCode, marketStatus, marketStatusWhere, statusWhere, statusWrite } from '../lib/statusSource.js';
import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import {
  dealsQuerySchema,
  paginated,
  reviewCreateSchema,
  type DealDto,
} from '@discvault/shared';
import { dealInclude, reviewInclude, serializeDeal, serializeReview } from '../lib/serializers.js';
import { conflict, forbidden, notFound, unauthorized } from '../errors.js';
import { parse } from '../lib/validation.js';
import { isPrismaError } from '../lib/prismaErrors.js';
import { dealStatusUpdateSchema } from '@discvault/shared';
import {
  notifyDealCreated,
  notifyEntryStatusChange,
  notifyDealResult,
} from '../notifications/events.js';

async function getDealForUser(app: FastifyInstance, id: string, userId: string) {
  const deal = await app.prisma.deal.findUnique({
    where: { id },
    include: dealInclude,
  });

  if (!deal) throw notFound('Сделка не найдена.');

  if (deal.buyerId !== userId && deal.sellerId !== userId) {
    throw forbidden('Эта сделка относится к другим пользователям.');
  }

  return deal;
}

export function registerDealRoutes(app: FastifyInstance): void {
  app.post(
    '/api/v1/market/:id/deals',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const user = request.user;
      if (!user) throw unauthorized();

      const { id } = request.params as { id: string };

      const entry = await app.prisma.marketEntry.findFirst({
        where: { id, deletedAt: null },
        select: { statusReference: { select: { code: true } },
          id: true,
          authorId: true,
          title: true,
          gameId: true,
          kind: true,
          listingType: true,
          priceMinor: true,
          version: true,
          author: { select: { statusReference: { select: { code: true } }, } },
          deals: {where: statusWhere({not: 'cancelled'}), select: {id: true}},
        },
      });

      if (!entry) throw notFound('Объявление не найдено.');

      if (
        moderationStatus(entry) !== 'visible' ||
        statusCode(entry.author) !== 'active'
      ) {
        throw conflict('ENTRY_NOT_AVAILABLE', 'Лот недоступен.');
      }

      if (entry.kind !== 'listing') {
        throw conflict(
          'AUCTION_DEAL_AUTOMATIC',
          'Сделка по аукциону создаётся автоматически после завершения торгов.',
        );
      }

      if (entry.authorId === user.id) {
        throw forbidden('Нельзя заключить сделку с самим собой.');
      }

      if (marketStatus(entry) !== 'active' || entry.deals.length) {
        throw conflict('ENTRY_NOT_AVAILABLE', 'Лот уже недоступен для сделки.');
      }

      const isPurchase = entry.listingType === 'purchase';
      const buyerId = isPurchase ? entry.authorId : user.id;
      const sellerId = isPurchase ? user.id : entry.authorId;

      try {
        const deal = await app.prisma.$transaction(async (tx) => {
          const updated = await tx.marketEntry.updateMany({
            where: {
              id,
              ...marketStatusWhere({status: 'active',moderationStatus: 'visible'}),
              deletedAt: null,
              author: { ...statusWhere('active') },
              deals: { none: statusWhere({not: 'cancelled'}) },
            },
            data: {
              ...await statusWrite(tx, 'MarketEntry', {status: 'closed'}, id),
              soldAt: null,
              version: { increment: 1 },
            },
          });

          if (updated.count === 0) {
            throw conflict('ENTRY_NOT_AVAILABLE', 'Лот уже недоступен для сделки.');
          }

          const deal = await tx.deal.create({
            data: {
              marketEntryId: id,
              entryTitle: entry.title,
              buyerId,
              sellerId,
              amountMinor: entry.priceMinor,
              ...await statusWrite(tx, 'Deal', {status: 'pending'}),
            },
            include: dealInclude,
          });

          await notifyDealCreated(tx, {
            dealId: deal.id,
            entry: { id: entry.id, title: entry.title, gameId: entry.gameId },
            actor: { id: user.id, displayName: user.displayName },
            counterpartyId: buyerId === user.id ? sellerId : buyerId,
            amountMinor: entry.priceMinor,
          });

          await notifyEntryStatusChange(tx, {
            entry: {
              id: entry.id,
              title: entry.title,
              gameId: entry.gameId,
              authorId: entry.authorId,
              version: entry.version + 1,
            },
            previousStatus: 'active',
            status: 'closed',
            excludedUserIds: [buyerId, sellerId],
          });

          return deal;
        });

        const body: DealDto = serializeDeal(deal, user.id);
        return reply.code(201).send(body);
      } catch (error) {
        if (isPrismaError(error, 'P2002')) {
          throw conflict('ENTRY_NOT_AVAILABLE', 'Сделка по этому лоту уже создана.');
        }
        throw error;
      }
    },
  );

  app.get(
    '/api/v1/deals',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const user = request.user;
      if (!user) throw unauthorized();

      const query = parse(dealsQuerySchema, request.query);

      const where: Prisma.DealWhereInput = {
        ...(query.entryId ? {marketEntryId: query.entryId} : {}),
        ...(query.statusId ? {statusId: query.statusId} : {}),
        ...(query.q ? {AND: [{OR: [{entryTitle: {contains: query.q, mode: 'insensitive' as const}}, {buyer: {displayName: {contains: query.q, mode: 'insensitive' as const}}}, {seller: {displayName: {contains: query.q, mode: 'insensitive' as const}}}]}]} : {}),
        ...(query.role === 'buyer'
          ? { buyerId: user.id }
          : query.role === 'seller'
            ? { sellerId: user.id }
            : { OR: [{ buyerId: user.id }, { sellerId: user.id }] }),
        ...(query.status !== 'all' ? statusWhere(query.status) : {}),
      };

      const [total, deals] = await app.prisma.$transaction([
        app.prisma.deal.count({ where }),
        app.prisma.deal.findMany({
          where,
          include: dealInclude,
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
        }),
      ]);

      return reply.send(
        paginated(
          deals.map((deal) => serializeDeal(deal, user.id)),
          total,
          query.page,
          query.pageSize,
        ),
      );
    },
  );

  app.get(
    '/api/v1/deals/:id',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const user = request.user;
      if (!user) throw unauthorized();

      const { id } = request.params as { id: string };
      const deal = await getDealForUser(app, id, user.id);

      return reply.send(serializeDeal(deal, user.id));
    },
  );

  app.post('/api/v1/deals/:id/chat', {preHandler: app.authenticate}, async request => {
    const user = request.user;
    if (!user) throw unauthorized();
    const deal = await getDealForUser(app, (request.params as {id: string}).id, user.id);
    const key = `deal:${deal.id}`;
    try {
      const chat = await app.prisma.chat.upsert({where: {key}, update: {}, create: {key, title: deal.entryTitle || deal.marketEntry.title, entryId: deal.marketEntryId, members: {create: [{userId: deal.buyerId}, {userId: deal.sellerId}]}}});
      return {id: chat.id};
    } catch (error) {
      if (!isPrismaError(error, 'P2002')) throw error;
      return {id: (await app.prisma.chat.findUniqueOrThrow({where: {key}})).id};
    }
  });

  app.patch(
    '/api/v1/deals/:id/status',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const user = request.user;
      if (!user) throw unauthorized();

      const { id } = request.params as { id: string };
      const input = parse(dealStatusUpdateSchema, request.body);

      const existing = await app.prisma.deal.findUnique({
        where: { id },
        select: { statusReference: { select: { code: true } },
          id: true,
          buyerId: true,
          sellerId: true,
          marketEntryId: true,
          marketEntry: { select: { statusReference: { select: { code: true } }, kind: true, deletedAt: true } },
        },
      });

      if (!existing) throw notFound('Сделка не найдена.');

      if (existing.buyerId !== user.id && existing.sellerId !== user.id) {
        throw forbidden('Эта сделка относится к другим пользователям.');
      }

      if (input.status === 'completed' && existing.buyerId !== user.id) {
        throw forbidden('Подтвердить получение и завершить сделку может только покупатель.');
      }

      if (statusCode(existing) !== 'pending') {
        throw conflict('DEAL_ALREADY_CLOSED', 'Сделка уже завершена или отменена.');
      }

      const deal = await app.prisma.$transaction(async (tx) => {
        const changed = await tx.deal.updateMany({
          where: { id, ...statusWhere('pending') },
          data: {
            ...await statusWrite(tx, 'Deal', {status: input.status}),
            completedAt: input.status === 'completed' ? new Date() : null,
            ...(input.status === 'cancelled' ? {cancelledAt: new Date(), cancelledById: user.id, cancellationReason: input.reason!} : {}),
          },
        });

        if (changed.count === 0) {
          throw conflict(
            'DEAL_ALREADY_CLOSED',
            'Сделка уже завершена или отменена.',
          );
        }

        await tx.marketEntry.update({where: {id: existing.marketEntryId}, data: {
          ...await statusWrite(tx, 'MarketEntry', {status: input.status === 'completed' ? 'sold' : 'closed'}, existing.marketEntryId),
          soldAt: input.status === 'completed' ? new Date() : null, version: {increment: 1},
        }});
        const updated = await tx.deal.findUniqueOrThrow({where: {id}, include: dealInclude});
        await notifyDealResult(tx, {dealId: id, entry: updated.marketEntry, actorId: user.id,
          counterpartyId: user.id === existing.buyerId ? existing.sellerId : existing.buyerId, status: input.status, reason: input.reason});
        return updated;
      });

      return reply.send(serializeDeal(deal, user.id));
    },
  );

  app.post(
    '/api/v1/deals/:id/reviews',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const user = request.user;
      if (!user) throw unauthorized();

      const { id } = request.params as { id: string };
      const input = parse(reviewCreateSchema, request.body);

      const deal = await getDealForUser(app, id, user.id);

      if (statusCode(deal) !== 'completed') {
        throw conflict('DEAL_NOT_COMPLETED', 'Отзыв можно оставить после завершения сделки.');
      }

      if (deal.reviews.some((review) => review.authorId === user.id)) {
        throw conflict('REVIEW_EXISTS', 'Вы уже оставили отзыв по этой сделке.');
      }

      const targetId = deal.buyerId === user.id ? deal.sellerId : deal.buyerId;

      try {
        const review = await app.prisma.$transaction(async (tx) => {
          const created = await tx.review.create({
            data: {
              dealId: id,
              authorId: user.id,
              targetId,
              rating: input.rating,
              text: input.text,
            },
            include: reviewInclude,
          });

          await tx.user.update({ include: {statusReference: {select: {code: true}}},
            where: { id: targetId },
            data: {
              ratingSum: { increment: input.rating },
              ratingCount: { increment: 1 },
            },
          });

          return created;
        });

        return reply.code(201).send(serializeReview(review));
      } catch (error) {
        if (isPrismaError(error, 'P2002')) {
          throw conflict('REVIEW_EXISTS', 'Вы уже оставили отзыв по этой сделке.');
        }
        throw error;
      }
    },
  );
}
