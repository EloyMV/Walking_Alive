import { formatPrice } from '../utils/shopFormat.js';

export default function AdminRouteCards({ rows, columns, view, currency }) {
  const render = (key, route) => columns.find((column) => column.key === key)?.render(route);
  return <div className={'admin-route-cards admin-route-cards-' + view}>
    {rows.map((route) => <article key={route._id} className={'admin-route-card' + (route.deletedAt ? ' route-row-deleted' : '')}>
      <div className="admin-route-card-main">{render('title', route)}</div>
      <div className="admin-route-card-relations">{render('relations', route)}</div>
      <div className="admin-route-card-controls"><span className="admin-route-price">{route.adminMinPrice == null ? 'Sin precio' : 'Desde ' + formatPrice(route.adminMinPrice, currency)}</span>
        <label><span>Dificultad</span>{render('difficulty', route)}</label>
        <label><span>Estado</span>{render('status', route)}</label>
        <div>{render('isActive', route)}</div>
      </div>
      <div className="admin-route-card-actions">{render('actions', route)}</div>
    </article>)}
  </div>;
}
