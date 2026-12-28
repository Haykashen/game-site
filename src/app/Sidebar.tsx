import { useUnreadChatCount } from '../context/ChatsContext';
import { Link, NavLink } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import { useCollection } from '../context/CollectionContext';
import { useNotifications } from '../context/NotificationsContext';
import { useModerationCount } from '../hooks/useModerationCount';
import { useServerAlertCount } from '../hooks/useServerAlertCount';
import { cx } from '../lib/cx';
import { NAV_GROUPS, MODERATION_NAV_GROUP, ADMINISTRATION_NAV_GROUP, SETTINGS_NAV_GROUP } from './navigation';
import type { NavItem, NavSectionId } from './navigation';

interface NavRowProps {
  item: NavItem;
  count: number | undefined;
  iconCount?: number | undefined;
  iconCountLabel?: string | undefined;
}

function NavRow({ item, count, iconCount, iconCountLabel }: NavRowProps) {
  const Icon = item.icon;
  const showIconCount = iconCount !== undefined && iconCount > 0;
  const label = showIconCount
    ? `${item.label}: ${iconCount} ${iconCountLabel ?? 'новых'}`
    : item.label;

  return (
    <NavLink
      to={item.path}
      end={item.path === '/games' || item.path === '/settings'}
      className={({ isActive }) => cx('nav-item', isActive && 'active')}
      title={label}
      aria-label={label}
    >
      <span className="nav-item__icon">
        <Icon size={18} aria-hidden="true" />
        {showIconCount && (
          <span className="nav-icon-badge" aria-hidden="true">
            {iconCount > 99 ? '99+' : iconCount}
          </span>
        )}
      </span>
      <span className="nav-item__label">{item.label}</span>
      {count !== undefined && count > 0 && <span className="nav-badge">{count}</span>}
    </NavLink>
  );
}

/** Desktop navigation, including the shared settings group after role-specific sections. */
export function Sidebar() {
  const { isModerator, isAdmin } = useAuth();
  const { ownedCount } = useCollection();
  const { unreadCount } = useNotifications();
  const unreadChats = useUnreadChatCount();
  const moderationCount = useModerationCount();
  const serverAlertCount = useServerAlertCount();
  const badges: Partial<Record<NavSectionId, number>> = {
    collection: ownedCount,
  };
  const iconBadges: Partial<Record<NavSectionId, number>> = {
    notifications: unreadCount,
    chats: unreadChats,
    marketReview: moderationCount,
    adminServer: serverAlertCount,
  };
  const groups = [...NAV_GROUPS,
    ...(isModerator ? [MODERATION_NAV_GROUP] : []),
    ...(isAdmin ? [ADMINISTRATION_NAV_GROUP] : []),
    SETTINGS_NAV_GROUP,
  ];

  return (
    <aside className="app-sidebar">
      <Link to="/games" className="app-sidebar__brand" aria-label="DiscVault — каталог игр">
        <BrandMark className="logo-icon" />
        <span className="logo-text">DiscVault</span>
      </Link>

      <div className="app-sidebar__nav" role="navigation" aria-label="Основная навигация">
        {groups.map((group) => (
          <div className="nav-group" key={group.id}>
            <p className="nav-group__label">{group.label}</p>
            {group.items.map((item) => (
              <NavRow
                key={item.id}
                item={item}
                count={badges[item.id]}
                iconCount={iconBadges[item.id]}
                iconCountLabel={
                  item.id === 'chats' ? 'непрочитанных сообщений' : item.id === 'notifications' ? 'непрочитанных' : item.id === 'marketReview' ? 'на проверке' : item.id === 'adminServer' ? 'предупреждений' : undefined
                }
              />
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
}
