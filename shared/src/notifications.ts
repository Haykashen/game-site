import { z } from 'zod';
import type { PublicUser } from './auth.js';
import { idSchema, paginationSchema } from './common.js';
import type { MarketKind } from './market.js';

export const notificationTypeSchema = z.enum([
  'bid_placed',
  'bid_outbid',
  'auction_won',
  'auction_lost',
  'auction_sold',
  'auction_closed',
  'entry_created',
  'entry_sold',
  'entry_closed',
  'entry_reopened',
  'entry_price_changed',
  'entry_approved',
  'entry_rejected',
  'deal_created',
  'deal_completed',
  'deal_cancelled',
]);

export type NotificationType = z.infer<typeof notificationTypeSchema>;

export const NOTIFICATION_GROUPS = {
  auctions: 'Ставки и аукционы',
  entries: 'Объявления и подписки',
  moderation: 'Модерация объявлений',
  deals: 'Сделки',
} as const;

export interface NotificationDefinition {
  label: string;
  description: string;
  group: keyof typeof NOTIFICATION_GROUPS;
  defaultEnabled: boolean;
}

/** Add metadata here when introducing a notification type: the settings API and UI use this registry. */
export const NOTIFICATION_DEFINITIONS: Record<NotificationType, NotificationDefinition> = {
  bid_placed: { label: 'Новые ставки', description: 'Ставки на ваши аукционы и на лоты, в которых вы участвовали или за которыми следите.', group: 'auctions', defaultEnabled: true },
  bid_outbid: { label: 'Ваша ставка перебита', description: 'Другой участник предложил больше на аукционе.', group: 'auctions', defaultEnabled: true },
  auction_won: { label: 'Победа на аукционе', description: 'Аукцион завершился вашей победой.', group: 'auctions', defaultEnabled: true },
  auction_lost: { label: 'Результаты участия', description: 'Аукцион завершился победой другого участника.', group: 'auctions', defaultEnabled: true },
  auction_sold: { label: 'Ваш лот продан', description: 'Ваш аукцион завершился с победителем.', group: 'auctions', defaultEnabled: true },
  auction_closed: { label: 'Аукцион завершён', description: 'Завершение аукционов, за которыми вы следите, в том числе без ставок.', group: 'auctions', defaultEnabled: true },
  entry_created: { label: 'Новые предложения по играм', description: 'Новые аукционы и объявления по играм, на которые вы подписаны.', group: 'entries', defaultEnabled: true },
  entry_sold: { label: 'Предмет продан', description: 'Предмет из объявления, за которым вы следите, продан.', group: 'entries', defaultEnabled: true },
  entry_closed: { label: 'Объявление закрыто', description: 'Закрытие объявлений, за которыми вы следите.', group: 'entries', defaultEnabled: true },
  entry_reopened: { label: 'Объявление снова активно', description: 'Возобновление объявлений, за которыми вы следите.', group: 'entries', defaultEnabled: true },
  entry_price_changed: { label: 'Изменение цены', description: 'Цена в объявлении, за которым вы следите, изменилась.', group: 'entries', defaultEnabled: true },
  entry_approved: { label: 'Объявление одобрено', description: 'Ваше объявление или аукцион прошло проверку.', group: 'moderation', defaultEnabled: true },
  entry_rejected: { label: 'Решение модератора', description: 'Отклонение, скрытие или удаление вашего объявления с указанием причины.', group: 'moderation', defaultEnabled: true },
  deal_created: { label: 'Новая сделка', description: 'По вашему предложению создана сделка.', group: 'deals', defaultEnabled: true },
  deal_completed: { label: 'Сделка завершена', description: 'Получение предмета подтверждено, можно оставить отзыв.', group: 'deals', defaultEnabled: true },
  deal_cancelled: { label: 'Сделка отменена', description: 'Отмена сделки с указанием причины.', group: 'deals', defaultEnabled: true },
};

export const notificationPreferenceUpdateSchema = z.object({
  type: notificationTypeSchema,
  enabled: z.boolean(),
}).strict();
export type NotificationPreferenceUpdate = z.infer<typeof notificationPreferenceUpdateSchema>;
export interface NotificationPreferenceDto extends NotificationDefinition {
  type: NotificationType;
  enabled: boolean;
}
export interface NotificationPreferencesDto {
  groups: typeof NOTIFICATION_GROUPS;
  items: NotificationPreferenceDto[];
}

export const notificationListQuerySchema = paginationSchema.extend({
  status: z.enum(['all', 'unread']).default('all'),
});

export const gameSubscriptionUpdateSchema = z.object({
  notifyAuctions: z.boolean().optional(),
  notifyListings: z.boolean().optional(),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
export type GameSubscriptionUpdate = z.infer<typeof gameSubscriptionUpdateSchema>;

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  marketEntryId: string | null;
  marketEntryTitle: string | null;
  marketEntryKind: MarketKind | null;
  gameId: string | null;
  gameTitle: string | null;
  actor: PublicUser | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationReadResponse {
  notification: NotificationDto;
  unreadCount: number;
}

export interface NotificationReadAllResponse {
  updated: number;
  unreadCount: number;
}

export interface GameSubscriptionDto {
  id: string;
  gameId: string;
  gameTitle: string;
  notifyAuctions: boolean;
  notifyListings: boolean;
  createdAt: string;
}

export interface MarketEntrySubscriptionDto {
  id: string;
  marketEntryId: string;
  entryTitle: string;
  entryKind: MarketKind;
  gameId: string;
  createdAt: string;
}

export interface SubscriptionListDto {
  games: GameSubscriptionDto[];
  entries: MarketEntrySubscriptionDto[];
}

/** Path parameter used by the subscription routes. */
export const subscriptionGameParamsSchema = z.object({ gameId: idSchema });
export const subscriptionEntryParamsSchema = z.object({ entryId: idSchema });
export const notificationParamsSchema = z.object({ id: z.string().uuid() });
