import { NavLink, Outlet } from 'react-router-dom';
import { ROUTES } from '../routes/paths';
import { entityConfigs } from '../features/entities/entityConfigs';
import useAuth from '../hooks/useAuth';
import Brand from './Brand';
import ErrorState from './ErrorState';
import ProfileAvatar from './ProfileAvatar';

export default function Layout() {
  const { profile, isAdmin, logout, loggingOut, logoutError } = useAuth();
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container nav-wrap">
          <Brand to={isAdmin ? ROUTES.routes : ROUTES.profile} />
          <nav className="nav-links" aria-label="Navegación principal">
            {isAdmin && <>
            <NavLink to={ROUTES.routes} end>Explorar rutas</NavLink>
            <NavLink to={ROUTES.routeNew} className="button button-small">+ Nueva ruta</NavLink>
            </>}
            <NavLink to={ROUTES.profile} className="profile-link"><ProfileAvatar profile={profile} /><span className="profile-link-label">Mi perfil · {profile.username || profile.name}</span></NavLink>
            <button type="button" className="button button-ghost button-small" onClick={logout} disabled={loggingOut}>{loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</button>
          </nav>
        </div>
      </header>
      {isAdmin && <nav className="entity-navigation" aria-label="Secciones de WalkingAlive">
        <div className="container entity-navigation-links">
          <NavLink to={ROUTES.routes}>Rutas</NavLink>
          {entityConfigs.map(({ key, plural }) => <NavLink key={key} to={ROUTES.entityList(key)}>{plural}</NavLink>)}
        </div>
      </nav>}
      <main className="container main-content">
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
