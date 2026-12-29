import { lazy, Suspense } from 'react';
import { LoadingState } from './components/LoadingState';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { PageMetadata } from './components/PageMetadata';
import {LegacyCommunityPage} from './pages/LegacyCommunityPage';
import { ChatsProvider } from './context/ChatsContext';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { AuthProvider } from './context/AuthContext';
import { CollectionProvider } from './context/CollectionContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { ThemeProvider } from './context/ThemeContext';
import { ServerAlertsProvider } from './hooks/useServerAlertCount';

const CollectionAddPage = lazy(() => import('./pages/CollectionAddPage').then(module => ({default: module.CollectionAddPage})));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage').then(module => ({default: module.AchievementsPage})));
const ChatsPage = lazy(() => import('./pages/ChatsPage').then(module => ({default: module.ChatsPage})));
const AccountPage = lazy(() => import('./pages/AccountPage').then(module => ({default: module.AccountPage})));
const AdminAnalyticsPage = lazy(() => import('./pages/AdminAnalyticsPage').then(module => ({default: module.AdminAnalyticsPage})));
const AdminServerPage = lazy(() => import('./pages/AdminServerPage').then(module => ({default: module.AdminServerPage})));
const DealsPage = lazy(() => import('./pages/DealsPage').then(module => ({default: module.DealsPage})));
const FeedPage = lazy(() => import('./pages/FeedPage').then(module => ({default: module.FeedPage})));
const AdminMarketPage = lazy(() => import('./pages/AdminMarketPage').then(module => ({default: module.AdminMarketPage})));
const AdminReportsPage = lazy(() => import('./pages/AdminReportsPage').then(module => ({default: module.AdminReportsPage})));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage').then(module => ({default: module.AdminUsersPage})));
const AdminDataPage = lazy(() => import('./pages/AdminDataPage').then(module => ({default: module.AdminDataPage})));
const AdminReferencePage = lazy(() => import('./pages/AdminReferencePage').then(module => ({default: module.AdminReferencePage})));
const AuctionsPage = lazy(() => import('./pages/AuctionsPage').then(module => ({default: module.AuctionsPage})));
const CollectionCopyPage = lazy(() => import('./pages/CollectionCopyPage').then(module => ({default: module.CollectionCopyPage})));
const CollectionLayout = lazy(() => import('./pages/CollectionPage').then(module => ({default: module.CollectionLayout})));
const DiscussionsPage = lazy(() => import('./pages/DiscussionsPage').then(module => ({default: module.DiscussionsPage})));
const GamesPage = lazy(() => import('./pages/GamesPage').then(module => ({default: module.GamesPage})));
const ListingsPage = lazy(() => import('./pages/ListingsPage').then(module => ({default: module.ListingsPage})));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then(module => ({default: module.NotificationsPage})));
const NotificationSettingsPage = lazy(() => import('./pages/NotificationSettingsPage').then(module => ({default: module.NotificationSettingsPage})));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then(module => ({default: module.SettingsPage})));
const StatsPage = lazy(() => import('./pages/StatsPage').then(module => ({default: module.StatsPage})));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage').then(module => ({default: module.UserProfilePage})));

export default function App() {
  return (
    <BrowserRouter>
      <PageMetadata />
      <ThemeProvider>
        <AuthProvider>
          <ServerAlertsProvider>
            <NotificationsProvider>
              <ChatsProvider>
                <CollectionProvider>
                  <AppShell>
                    <RouteContent/>
                  </AppShell>
                </CollectionProvider>
              </ChatsProvider>
            </NotificationsProvider>
          </ServerAlertsProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

function RouteContent() {
  const location = useLocation();
  return <RouteErrorBoundary resetKey={location.pathname + location.search}><Suspense fallback={<LoadingState message="Открываем страницу…" />}>
    <Routes>
      <Route path="/" element={<Navigate to="/games" replace />} />
      <Route path="/games" element={<GamesPage />} />
      <Route path="/feed" element={<FeedPage />} />
      <Route path="/auctions" element={<AuctionsPage />} />
      <Route path="/listings" element={<ListingsPage />} />
      <Route
        path="/listings/sales"
        element={<ListingsPage listingType="sale" />}
      />
      <Route
        path="/listings/purchases"
        element={<ListingsPage listingType="purchase" />}
      />
      <Route
        path="/listings/exchange"
        element={<ListingsPage listingType="exchange" />}
      />
      <Route path="/chats" element={<ChatsPage />} />
      <Route path="/deals" element={<DealsPage />} />
      <Route path="/discussions" element={<DiscussionsPage />} />
      <Route path="/news" element={<LegacyCommunityPage kind="news" />} />
      <Route path="/community/showcase" element={<LegacyCommunityPage kind="showcase" />} />
      <Route path="/collection" element={<CollectionLayout />}>
        <Route path="new" element={<CollectionAddPage />} />
        <Route path=":editionId" element={<CollectionCopyPage />} />
      </Route>
      <Route path="/achievements" element={<AchievementsPage />} />
      <Route path="/stats" element={<StatsPage />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/settings/notifications" element={<NotificationSettingsPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/users/:id" element={<UserProfilePage />} />
      <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
      <Route path="/admin/server" element={<AdminServerPage />} />
      <Route path="/admin/market" element={<AdminMarketPage />} />
      <Route path="/admin/reports" element={<AdminReportsPage />} />
      <Route path="/admin/users" element={<AdminUsersPage />} />
      <Route path="/admin/data/:table?" element={<AdminDataPage />} />
      <Route path="/admin/reference/:table?" element={<AdminReferencePage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/games" replace />} />
    </Routes>
  </Suspense></RouteErrorBoundary>;
}
