import { PageMetadata } from './components/PageMetadata';
import { CollectionAddPage } from './pages/CollectionAddPage';
import { AchievementsPage } from './pages/AchievementsPage';
import {LegacyCommunityPage} from './pages/LegacyCommunityPage';
import { ChatsProvider } from './context/ChatsContext';
import { ChatsPage } from './pages/ChatsPage';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { AuthProvider } from './context/AuthContext';
import { CollectionProvider } from './context/CollectionContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { ThemeProvider } from './context/ThemeContext';
import { AccountPage } from './pages/AccountPage';
import { AdminAnalyticsPage } from './pages/AdminAnalyticsPage';
import { AdminServerPage } from './pages/AdminServerPage';
import { DealsPage } from './pages/DealsPage';
import { FeedPage } from './pages/FeedPage';
import { ServerAlertsProvider } from './hooks/useServerAlertCount';
import { AdminMarketPage } from './pages/AdminMarketPage';
import { AdminReportsPage } from './pages/AdminReportsPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AdminDataPage } from './pages/AdminDataPage';
import { AdminReferencePage } from './pages/AdminReferencePage';
import { AuctionsPage } from './pages/AuctionsPage';
import { CollectionCopyPage } from './pages/CollectionCopyPage';
import { CollectionLayout } from './pages/CollectionPage';
import { DiscussionsPage } from './pages/DiscussionsPage';
import { GamesPage } from './pages/GamesPage';
import { ListingsPage } from './pages/ListingsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { NotificationSettingsPage } from './pages/NotificationSettingsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StatsPage } from './pages/StatsPage';
import { UserProfilePage } from './pages/UserProfilePage';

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
