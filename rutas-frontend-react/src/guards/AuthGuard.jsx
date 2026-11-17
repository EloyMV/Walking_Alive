import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import ErrorState from '../components/ErrorState';
import { ROUTES } from '../routes/paths';

export default function AuthGuard() {
  const { profile, loading, error, refreshProfile, logout, loggingOut, logoutError } = useAuth();
  const location = useLocation();
  if (loading) return <main className="container main-content" role="status">Comprobando tu sesión…</main>;
  if (error) return <main className="container main-content">
    <ErrorState message={error} onRetry={refreshProfile} />
    {logoutError && <ErrorState message={logoutError} />}
    <button className="button button-ghost" onClick={logout} disabled={loggingOut}>{loggingOut ? 'Cerrando sesión…' : 'Volver al inicio de sesión'}</button>
  </main>;
  if (!profile) return <Navigate to={ROUTES.login} replace state={{ from: location.pathname + location.search + location.hash }} />;
  return <Outlet />;
}
