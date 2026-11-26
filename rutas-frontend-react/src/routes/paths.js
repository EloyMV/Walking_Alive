export const ROUTES = {
  home: '/',
  shop: '/shop',
  details: (slug = ':slug') => '/shop/' + (slug === ':slug' ? slug : encodeURIComponent(slug)),
  login: '/login',
  profile: '/profile',
  routes: '/routes',
  routeNew: '/routes/new',
  routeEdit: (id = ':id') => `/routes/${id}/edit`,
  entityList: (entity) => `/${entity}`,
  entityNew: (entity) => `/${entity}/new`,
  entityEdit: (entity, id = ':id') => `/${entity}/${id}/edit`
};
