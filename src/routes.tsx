import { Navigate, useParams, useLocation } from 'react-router';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import MediaKitPage from './pages/MediaKitPage';
import PublicPressPage from './pages/PublicPressPage';
import UnsubscribePage from './pages/UnsubscribePage';
import MarketplacePage from './pages/MarketplacePage';
import MarketingPage from './pages/MarketingPage';
import WatchlistPage from './pages/WatchlistPage';
import ScreenerPage from './pages/ScreenerPage';
import BacktestPage from './pages/BacktestPage';
import CollectionsPage from './pages/CollectionsPage';
import CollectionDetailPage from './pages/CollectionDetailPage';
import CreatorEarningsPage from './pages/CreatorEarningsPage';
import FlaggedTradesPage from './pages/FlaggedTradesPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ReferralHoldsPage from './pages/ReferralHoldsPage';
import CreatorDetailPage from './pages/CreatorDetailPage';
import CreatorDashboardPage from './pages/CreatorDashboardPage';
import CreatorPublicProfilePage from './pages/CreatorPublicProfilePage';
import NotificationsPage from './pages/NotificationsPage';
import OtcTradePage from './pages/OtcTradePage';
import AccountSettingsPage from './pages/AccountSettingsPage';
import NotificationPreferencesPage from './pages/NotificationPreferencesPage';
import PriceAlertsSettingsPage from './pages/PriceAlertsSettingsPage';
import TransactionHistoryPage from './pages/TransactionHistoryPage';
import LeaderboardPage from './pages/LeaderboardPage';
import DiscoveryPage from './pages/DiscoveryPage';
import ProfilePage from './pages/ProfilePage';
import FollowingPage from './pages/FollowingPage';
import ComparePage from './pages/ComparePage';
import { creatorPath, creatorDashboardPath } from './lib/routes';

/**
 * Redirect /creator/:id  →  /creators/:id
 * Preserves query string and hash.
 */
function RedirectCreatorDetail() {
	const { id = '' } = useParams<{ id: string }>();
	const { search, hash } = useLocation();
	return <Navigate to={`${creatorPath(id)}${search}${hash}`} replace />;
}

/**
 * Redirect /creator/:id/dashboard  →  /creators/:id/dashboard
 * Preserves query string and hash.
 */
function RedirectCreatorDashboard() {
	const { id = '' } = useParams<{ id: string }>();
	const { search, hash } = useLocation();
	return <Navigate to={`${creatorDashboardPath(id)}${search}${hash}`} replace />;
}

export const routes = [
	{
		path: '/',
		element: <HomePage />,
	},
	{
		path: '/creators',
		element: <HomePage />,
	},
	{
		path: '/leaderboard',
		element: <LeaderboardPage />,
	},
	// ── Canonical creator routes ──────────────────────────────────────────
	{
		path: '/creators/:id',
		element: <CreatorDetailPage />,
	},
	{
		path: '/creators/:id/dashboard',
		element: <CreatorDashboardPage />,
	},
	// ── Legacy alias redirects (preserve params + query strings) ─────────
	{
		path: '/creator/:id',
		element: <RedirectCreatorDetail />,
	},
	{
		path: '/creator/:id/dashboard',
		element: <RedirectCreatorDashboard />,
	},
	// ── Other pages ───────────────────────────────────────────────────────
	{
		path: '/notifications',
		element: <NotificationsPage />,
	},
	{
		path: '/profile',
		element: <ProfilePage />,
	},
	{
		path: '/following',
		element: <FollowingPage />,
	},
	{
		path: '/compare',
		element: <ComparePage />,
	},
	{
		path: '/admin/dashboard',
		element: <AdminDashboardPage />,
	},
	{
		path: '*',
		element: <NotFoundPage />,
	},
];
