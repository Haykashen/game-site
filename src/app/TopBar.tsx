import { useUnreadChatCount } from '../context/ChatsContext';
import { Bell, MessageCircle, Moon, Sun, UserRound } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { HeaderIconButton } from '../components/ui/HeaderIconButton';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationsContext';
import { useThemeContext } from '../context/ThemeContext';
import { cx } from '../lib/cx';
import { DEFAULT_BANNER, HEADER_BANNERS, PROFILE_BANNER } from './headerBanners';
import { findNavItem } from './navigation';
import { HeaderToolbarDisplayContext, useHeaderToolbarContent } from '../context/HeaderToolbarContext';

/** The shared page header: identity, optional page-owned search, and utility actions. */
export function TopBar() {
  const search = useHeaderToolbarContent();
  const { pathname } = useLocation();
  const { toggleTheme } = useThemeContext();
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const unreadChats = useUnreadChatCount();
  const chatLabel = unreadChats > 0 ? `Чаты: ${unreadChats} непрочитанных сообщений` : 'Чаты';
  const section = findNavItem(pathname);
  const isProfile = pathname.startsWith('/users/');
  const banner = section ? HEADER_BANNERS[section.id] : isProfile ? PROFILE_BANNER : DEFAULT_BANNER;
  const BannerIcon = section?.icon ?? UserRound;
  const pageTitle = section?.pageTitle ?? (isProfile ? 'Профиль коллекционера' : 'DiscVault');
  const notificationLabel =
    unreadCount > 0
      ? `Уведомления: ${unreadCount} непрочитанных`
      : 'Уведомления';

  return (
    <div className={cx('app-topbar', `app-topbar--${banner.tone}`, Boolean(search) && 'app-topbar--search')}>
      <div className="app-topbar__banner" aria-hidden="true">
        <span className="app-topbar__banner-grid" />
        {!search && <span className="app-topbar__banner-art">
          <BannerIcon size={118} strokeWidth={1.1} />
        </span>}
        <span className="app-topbar__banner-rule" />
      </div>

      <Link to="/games" className="app-topbar__brand" aria-label="DiscVault — каталог игр">
        <BrandMark className="app-topbar__brand-mark" size={30} />
      </Link>

      <div className="app-topbar__heading">
        <span className="app-topbar__eyebrow" aria-hidden="true">{banner.kicker}</span>
        <span className="app-topbar__title">{pageTitle}</span>
      </div>

      {search && <div className="app-topbar__search-slot">
        <HeaderToolbarDisplayContext.Provider value={true}>{search}</HeaderToolbarDisplayContext.Provider>
      </div>}
      <div className="app-topbar__actions">
        <HeaderIconButton to="/chats" label={chatLabel} title={chatLabel}
          aria-current={pathname === '/chats' ? 'page' : undefined}>
          <MessageCircle size={19} aria-hidden="true" />
          {unreadChats > 0 && <span className="topbar-notifications__badge" aria-hidden="true">{unreadChats > 99 ? '99+' : unreadChats}</span>}
        </HeaderIconButton>
        <HeaderIconButton
          to="/notifications"

          label={notificationLabel}
          title={notificationLabel}
        >
          <Bell size={19} aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="topbar-notifications__badge" aria-hidden="true">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </HeaderIconButton>
        <HeaderIconButton label="Переключить тему" onClick={toggleTheme}>
          <Sun size={20} className="sun-icon" />
          <Moon size={20} className="moon-icon" />
        </HeaderIconButton>
        <HeaderIconButton
          to="/account"
          accent
          label={user ? `Аккаунт: ${user.displayName}` : 'Аккаунт'}
          title={user ? user.displayName : 'Гость'}
        >
          <UserRound size={18} aria-hidden="true" />
        </HeaderIconButton>
      </div>
    </div>
  );
}
