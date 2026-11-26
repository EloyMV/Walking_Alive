import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '../routes/paths';
import { entityConfigs } from '../features/entities/entityConfigs';
import useAuth from '../hooks/useAuth';
import Brand from './Brand';
import ErrorState from './ErrorState';
import ProfileAvatar from './ProfileAvatar';

export default function Layout() {
  const { profile, isAdmin, loading, logout, loggingOut, logoutError } = useAuth();
  const { pathname } = useLocation();
  const inAdmin = [ROUTES.routes, ...entityConfigs.map(({ key }) => '/' + key)].some((path) => pathname === path || pathname.startsWith(path + '/'));
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Saltar al contenido</a>
      <header className="topbar">
        <div className="container nav-wrap">
          <Brand to={ROUTES.home} />
          <nav className="nav-links" aria-label="Navegación principal">
            <NavLink to={ROUTES.home} end>Inicio</NavLink>
            <NavLink to={ROUTES.shop}>Explorar rutas</NavLink>
            {isAdmin && <NavLink to={ROUTES.routes} className="admin-entry">Administración</NavLink>}
            {profile ? <>
              <NavLink to={ROUTES.profile} className="profile-link"><ProfileAvatar profile={profile} /><span className="profile-link-label">Mi perfil · {profile.username || profile.name}</span></NavLink>
              <button type="button" className="button button-ghost button-small" onClick={logout} disabled={loggingOut}>{loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</button>
            </> : loading ? <span className="muted" role="status">Comprobando sesión…</span> : <NavLink to={ROUTES.login} className="button button-small">Iniciar sesión ↗</NavLink>}
          </nav>
        </div>
      </header>
      {isAdmin && inAdmin && <nav className="entity-navigation" aria-label="Administración de WalkingAlive">
        <div className="container entity-navigation-links">
          <NavLink to={ROUTES.routes}>Rutas</NavLink>
          {entityConfigs.map(({ key, plural }) => <NavLink key={key} to={ROUTES.entityList(key)}>{plural}</NavLink>)}
          <NavLink to={ROUTES.routeNew}>+ Nueva ruta</NavLink>
        </div>
      </nav>}
      <main id="main-content" className="container main-content">
        {logoutError && <ErrorState message={logoutError} />}
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container footer-wrap">
          <strong>WalkingAlive</strong>
          <span>Deja que el camino te sorprenda.</span>
          <span>Hecho para salir ahí fuera.</span>
        </div>
      </footer>
    </div>
  );
}
