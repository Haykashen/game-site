import { useBrowseState } from '../hooks/useBrowseState';
import { ErrorMessage, EmptyState } from '../components/ui/Feedback';
import { LoadingState } from '../components/LoadingState';
import {
  BadgeCheck,
  Bell,
  CircleX,
  Clock,
  EyeOff,
  Gavel,
  Handshake,
  RotateCcw,
  ShoppingBag,
  Tag,
  TrendingDown,
  Trophy,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import type { NotificationDto, NotificationType } from '@discvault/shared';
import {
  deleteAllNotifications,
  errorMessage,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api';
import { IconButton } from '../components/ui/IconButton';
import { PageHeading } from '../components/PageHeading';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationsContext';
import { cx } from '../lib/cx';
import { formatMarketDateTime } from '../lib/market';

const PAGE_SIZE = 20;

const NOTIFICATION_ICONS: Partial<Record<NotificationType, LucideIcon>> = {
  bid_placed: Gavel,
  bid_outbid: TrendingDown,
  auction_won: Trophy,
  auction_lost: CircleX,
  auction_sold: BadgeCheck,
  auction_closed: Clock,
  entry_created: Bell,
  entry_sold: ShoppingBag,
  entry_closed: EyeOff,
  entry_reopened: RotateCcw,
  entry_price_changed: Tag,
  entry_approved: BadgeCheck,
  entry_rejected: CircleX,
  deal_created: Handshake,
  deal_completed: BadgeCheck,
  deal_cancelled: CircleX,
};

type NotificationFilter = 'all' | 'unread';

/** Inbox for lot, listing and game notifications. */
export function NotificationsPage() {
  const { status, isAuthenticated } = useAuth();
  const { unreadCount, applyUnreadCount } = useNotifications();
  const navigate = useNavigate();
  const [filter, setFilter] = useBrowseState<NotificationFilter>('filter', 'all');
  const [page, setPage] = useBrowseState('page', 1);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const [isDeleting, setIsDeleting] = useState(false);
  const deleteAll = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteAllNotifications();
      setNotifications([]); setTotal(0); setHasMore(false); setPage(1); applyUnreadCount(0);
    } catch (err) { setError(errorMessage(err)); }
    finally { setIsDeleting(false); }
  };

  const isApiMode = status === 'api';

  const load = useCallback(async () => {
    if (!isApiMode || !isAuthenticated) {
      setNotifications([]);
      setTotal(0);
      setHasMore(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await listNotifications({
        status: filter,
        page,
        pageSize: PAGE_SIZE,
      });
      setNotifications(response.items);
      setTotal(response.total);
      setHasMore(response.hasMore);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [filter, isApiMode, isAuthenticated, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openNotification = async (notification: NotificationDto) => {
    let current = notification;

    if (!notification.readAt) {
      try {
        const response = await markNotificationRead(notification.id);
        current = response.notification;
        applyUnreadCount(response.unreadCount);
        setNotifications((previous) =>
          previous.map((item) =>
            item.id === response.notification.id ? response.notification : item,
          ),
        );
        if (filter === 'unread') {
          setNotifications((previous) =>
            previous.filter((item) => item.id !== response.notification.id),
          );
          setTotal((previous) => Math.max(0, previous - 1));
        }
      } catch (readError) {
        setError(errorMessage(readError));
        return;
      }
    }

    if (current.type.startsWith('deal_')) {
      navigate(`/deals${current.marketEntryId ? `?entry=${encodeURIComponent(current.marketEntryId)}` : ''}`);
      return;
    }
    if (current.marketEntryId) {
      const section = current.marketEntryKind === 'auction' ? 'auctions' : 'listings';
      navigate(`/${section}?item=${encodeURIComponent(current.marketEntryId)}`);
      return;
    }

    if (current.gameId) {
      navigate(`/games?game=${encodeURIComponent(current.gameId)}`);
    }
  };

  const markAllRead = async () => {
    setIsMarkingAll(true);
    setError(null);

    try {
      const response = await markAllNotificationsRead();
      applyUnreadCount(response.unreadCount);
      const readAt = new Date().toISOString();
      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          readAt: notification.readAt ?? readAt,
        })),
      );
      if (filter === 'unread') {
        setNotifications([]);
        setTotal(0);
        setHasMore(false);
      }
    } catch (markError) {
      setError(errorMessage(markError));
    } finally {
      setIsMarkingAll(false);
    }
  };

  const changeFilter = (nextFilter: NotificationFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  return (
    <div className="notifications-page">
      <PageHeading
        eyebrow="SETTINGS / NOTIFICATIONS"
        title="Уведомления"
        description="Ставки и закрытие лотов, новые объявления по играм, за которыми вы следите, и сделки."
        action={
          isAuthenticated && unreadCount > 0 ? (
            <button
              type="button"
              className="btn-secondary notifications__mark-all"
              onClick={() => void markAllRead()}
              disabled={isMarkingAll || isDeleting}
            >
              <BadgeCheck size={16} aria-hidden="true" />
              {isMarkingAll ? 'Отмечаем…' : 'Прочитать всё'}
            </button>
          ) : undefined
        }
      />

      <p><Link to="/settings/notifications">Настроить уведомления</Link></p>

      {!isApiMode ? (
        <div className="notifications-state">
          <Bell size={28} aria-hidden="true" />
          <h2>Уведомления доступны в сетевом режиме</h2>
          <p>
            Автономная версия хранит данные в браузере и не отправляет события на
            сервер. Запустите приложение с API, чтобы получать уведомления.
          </p>
        </div>
      ) : !isAuthenticated ? (
        <div className="notifications-state">
          <Bell size={28} aria-hidden="true" />
          <h2>Войдите, чтобы получать уведомления</h2>
          <p>
            Подпишитесь на игру или лот, и мы сообщим о новых ставках, закрытии
            торгов и новых объявлениях.
          </p>
          <Link className="btn-secondary" to="/account">
            Войти в аккаунт
          </Link>
        </div>
      ) : (
        <>
          <div className="notifications-toolbar">
            <div className="notifications-tabs" role="group" aria-label="Фильтр уведомлений">
              <button
                type="button"
                className={cx('notifications-tab', filter === 'all' && 'active')}
                aria-pressed={filter === 'all'}
                onClick={() => changeFilter('all')}
              >
                Все
              </button>
              <button
                type="button"
                className={cx('notifications-tab', filter === 'unread' && 'active')}
                aria-pressed={filter === 'unread'}
                onClick={() => changeFilter('unread')}
              >
                Непрочитанные
                {unreadCount > 0 && (
                  <span className="notifications-tab__count">{unreadCount}</span>
                )}
              </button>
            </div>
            <div className="notifications-toolbar__actions">
              <span className="notifications-toolbar__count">
                {total > 0 ? `${total} всего` : 'Пока пусто'}
              </span>
              <IconButton
                label="Удалить все уведомления"
                title="Удалить все уведомления"
                disabled={isDeleting || isLoading || isMarkingAll}
                onClick={() => void deleteAll()}
              >
                <Trash2 size={20} aria-hidden="true" />
              </IconButton>
            </div>
          </div>

          {error && (
            <ErrorMessage onRetry={() => void load()}>{error}</ErrorMessage>
          )}

          {isLoading && notifications.length === 0 ? (
            <LoadingState message="Загружаем уведомления…" />
          ) : notifications.length === 0 ? (
            <EmptyState title={filter === "unread" ? "Непрочитанных нет" : "Уведомлений пока нет"} description="Подпишитесь на интересующие игры и объявления, чтобы получать обновления." action={<Link className="btn-secondary" to="/games">Перейти в каталог</Link>} />
          ) : (
            <ul className="notifications-list">
              {notifications.map((notification) => {
                const Icon = NOTIFICATION_ICONS[notification.type] ?? Bell;
                const isUnread = !notification.readAt;

                return (
                  <li key={notification.id}>
                    <button
                      type="button"
                      className={cx(
                        'notification-card',
                        isUnread && 'notification-card--unread',
                      )}
                      onClick={() => void openNotification(notification)}
                    >
                      <span className="notification-card__icon" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <span className="notification-card__body">
                        <span className="notification-card__head">
                          <span className="notification-card__title">
                            {notification.title}
                          </span>
                          <time
                            className="notification-card__time"
                            dateTime={notification.createdAt}
                          >
                            {formatMarketDateTime(notification.createdAt)}
                          </time>
                        </span>
                        <span className="notification-card__message">
                          {notification.message}
                        </span>
                        {(notification.marketEntryTitle || notification.gameTitle) && (
                          <span className="notification-card__context">
                            {notification.marketEntryTitle
                              ? `Лот: ${notification.marketEntryTitle}`
                              : `Игра: ${notification.gameTitle}`}
                          </span>
                        )}
                      </span>
                      {isUnread && (
                        <>
                          <span
                            className="notification-card__dot"
                            aria-hidden="true"
                          />
                          <span className="sr-only">Непрочитанное</span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {(page > 1 || hasMore) && (
            <div className="notifications-pagination">
              <button
                type="button"
                className="btn-secondary"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((previous) => Math.max(1, previous - 1))}
              >
                Назад
              </button>
              <span>Страница {page}</span>
              <button
                type="button"
                className="btn-secondary"
                disabled={!hasMore || isLoading}
                onClick={() => setPage((previous) => previous + 1)}
              >
                Дальше
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
