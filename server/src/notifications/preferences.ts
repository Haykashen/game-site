import type { NotificationType, Prisma, PrismaClient } from '@prisma/client';
import { NOTIFICATION_DEFINITIONS, NOTIFICATION_GROUPS, type NotificationDefinition, type NotificationPreferencesDto } from '@discvault/shared';

type Db = PrismaClient | Prisma.TransactionClient;
// Exhaustive against the database enum as well as the shared API type.
const definitions: Record<NotificationType, NotificationDefinition> = NOTIFICATION_DEFINITIONS;

export async function getNotificationPreferences(db: Db, userId: string): Promise<NotificationPreferencesDto> {
  const saved = await db.notificationPreference.findMany({ where: { userId }, select: { type: true, enabled: true } });
  const overrides = new Map(saved.map(item => [item.type, item.enabled]));
  return {
    groups: NOTIFICATION_GROUPS,
    items: (Object.keys(definitions) as NotificationType[]).map(type => ({
      type, ...definitions[type], enabled: overrides.get(type) ?? definitions[type].defaultEnabled,
    })),
  };
}

/** Apply preferences at delivery, including fan-out and calls inside business transactions. */
export async function filterNotificationRecipients<T extends { userId: string; type: NotificationType }>(db: Db, rows: readonly T[]): Promise<T[]> {
  if (!rows.length) return [];
  const saved = await db.notificationPreference.findMany({
    where: { userId: { in: [...new Set(rows.map(row => row.userId))] }, type: { in: [...new Set(rows.map(row => row.type))] } },
    select: { userId: true, type: true, enabled: true },
  });
  const overrides = new Map(saved.map(item => [`${item.userId}:${item.type}`, item.enabled]));
  return rows.filter(row => overrides.get(`${row.userId}:${row.type}`) ?? definitions[row.type].defaultEnabled);
}
