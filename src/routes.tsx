import { Navigate, useParams, useLocation } from 'react-router';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import CreatorDetailPage from './pages/CreatorDetailPage';
import CreatorDashboardPage from './pages/CreatorDashboardPage';
import NotificationsPage from './pages/NotificationsPage';
import LeaderboardPage from './pages/LeaderboardPage';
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
