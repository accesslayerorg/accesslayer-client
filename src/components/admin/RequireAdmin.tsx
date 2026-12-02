import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../../hooks/useAuth'; // ADJUST: must expose the user's role

export default function RequireAdmin() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (user?.role !== 'admin') return <Navigate to="/" replace />;
  return <Outlet />;
}
