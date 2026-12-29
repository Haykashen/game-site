import { useEffect } from 'react';
import { useBrowseContext } from '../hooks/useBrowseContext';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { MobileNav } from './MobileNav';
import { findNavItem } from './navigation';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { HeaderToolbarProvider } from '../context/HeaderToolbarContext';
import '../styles/inlineHeader.css';
import '../components/ui/iconButton.css';
import '../components/ui/button.css';
import '../components/ui/formControl.css';

/** Fixed sidebar + sticky utility bar on desktop, bottom tabs on mobile. */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const section = findNavItem(pathname);
  useBrowseContext();

  useEffect(() => {
    const title =
      section?.pageTitle ??
      (pathname.startsWith('/users/') ? 'Профиль коллекционера' : null);
    document.title = title ? `${title} — DiscVault` : 'DiscVault';
  }, [pathname, section]);

  return (
    <HeaderToolbarProvider routeKey={pathname}>
      <div className="app-shell">
        <Sidebar />
        <div className="app-main">
          <TopBar />
          <main className="app-content max-w-7xl">{children}</main>
          <MobileNav />
        </div>
      </div>
    </HeaderToolbarProvider>
  );
}
