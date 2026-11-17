import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { ROUTES } from '../routes/paths';

export default function AdminGuard() {
  const { isAdmin } = useAuth();
  const location = useLocation();
  if (!isAdmin) return <Navigate to={ROUTES.login} replace state={{ from: location.pathname + location.search + location.hash }} />;
  return <Outlet />;
}
