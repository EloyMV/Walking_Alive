import { lazy, Suspense } from 'react';
import { Link, Outlet, Route, Routes } from 'react-router-dom';
import Layout from '../components/Layout';
import Skeleton from '../components/Skeleton';
import { ROUTES } from './paths';
import { entityConfigs } from '../features/entities/entityConfigs';
import AuthGuard from '../guards/AuthGuard';
import AdminGuard from '../guards/AdminGuard';
import { RoutesProvider } from '../context/RoutesContext';
import useAuth from '../hooks/useAuth';

const Home = lazy(() => import('../pages/Home'));
const Shop = lazy(() => import('../pages/Shop'));
const Details = lazy(() => import('../pages/Details'));
const RouteList = lazy(() => import('../pages/RouteList'));
const RouteCreate = lazy(() => import('../pages/RouteCreate'));
const RouteEdit = lazy(() => import('../pages/RouteEdit'));
const EntityList = lazy(() => import('../pages/EntityList'));
const EntityEditor = lazy(() => import('../pages/EntityEditor'));
const Login = lazy(() => import('../pages/Login'));
const Profile = lazy(() => import('../pages/Profile'));

function AdminLayout() {
  const { profile } = useAuth();
  return <RoutesProvider key={profile._id}><Outlet /></RoutesProvider>;
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<main className="container main-content"><Skeleton rows={4} /></main>}>
      <Routes>
        <Route path={ROUTES.login} element={<Login />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path={ROUTES.shop} element={<Shop />} />
          <Route path={ROUTES.details()} element={<Details />} />
          <Route element={<AuthGuard />}>
            <Route path={ROUTES.profile} element={<Profile />} />
            <Route element={<AdminGuard />}>
              <Route element={<AdminLayout />}>
                <Route path={ROUTES.routes} element={<RouteList />} />
                <Route path={ROUTES.routeNew} element={<RouteCreate />} />
                <Route path={ROUTES.routeEdit()} element={<RouteEdit />} />
                {entityConfigs.map((config) => <Route key={config.key} path={'/' + config.key} element={<EntityList key={config.key} config={config} />} />)}
                {entityConfigs.map((config) => <Route key={config.key + '-new'} path={'/' + config.key + '/new'} element={<EntityEditor key={config.key + '-new'} config={config} />} />)}
                {entityConfigs.map((config) => <Route key={config.key + '-edit'} path={'/' + config.key + '/:id/edit'} element={<EntityEditor key={config.key + '-edit'} config={config} editing />} />)}
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<section className="catalog-empty"><p className="eyebrow">FUERA DEL CAMINO · 404</p><h1>Este sendero no existe</h1><p>Vuelve al inicio para encontrar tu próxima ruta.</p><Link to={ROUTES.home} className="button">Volver al inicio</Link></section>} />
        </Route>
      </Routes>
    </Suspense>
  );
}
