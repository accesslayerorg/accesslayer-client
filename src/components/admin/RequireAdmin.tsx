import { Navigate, Outlet } from 'react-router';
import { authService } from '@/services/auth.service';

export default function RequireAdmin() {
	const user = authService.getUser();
	if (!user) return <Navigate to="/" replace />;
	return <Outlet />;
}
