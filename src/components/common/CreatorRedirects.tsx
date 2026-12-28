import { Navigate, useParams, useLocation } from 'react-router';
import { creatorPath, creatorDashboardPath } from '@/lib/routes';

/**
 * Redirect /creator/:id  →  /creators/:id
 * Preserves query string and hash.
 */
export function RedirectCreatorDetail() {
	const { id = '' } = useParams<{ id: string }>();
	const { search, hash } = useLocation();
	return <Navigate to={`${creatorPath(id)}${search}${hash}`} replace />;
}

/**
 * Redirect /creator/:id/dashboard  →  /creators/:id/dashboard
 * Preserves query string and hash.
 */
export function RedirectCreatorDashboard() {
	const { id = '' } = useParams<{ id: string }>();
	const { search, hash } = useLocation();
	return <Navigate to={`${creatorDashboardPath(id)}${search}${hash}`} replace />;
}
