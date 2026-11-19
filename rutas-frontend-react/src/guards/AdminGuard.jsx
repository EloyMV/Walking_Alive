import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { ROUTES } from '../routes/paths';

export default function AdminGuard() {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to={ROUTES.profile} replace />;
  return <Outlet />;
}
