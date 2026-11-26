import { Link } from 'react-router-dom';
import { ROUTES } from '../routes/paths';
import { calendarDays, calendarDateKey, currentCalendarMonth, shiftCalendarMonth, validCalendarMonth } from '../utils/routeCalendar.js';
import { getRouteStatus } from '../features/routes/routeStatus.js';

export default function RouteCalendar({ routes, month: requestedMonth, onMonthChange }) {
  const month = validCalendarMonth(requestedMonth) ? requestedMonth : currentCalendarMonth();
  const days = calendarDays(month);
  const dated = new Map();
  const undated = [];
  for (const route of routes) {
    const key = calendarDateKey(route.startAt);
    if (!key) undated.push(route);
    else dated.set(key, [...(dated.get(key) || []), route]);
  }
  const monthLabel = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + '-01T12:00:00Z'));
  const time = (date) => new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }).format(new Date(date));
  const title = (route) => route.deletedAt ? <span>{route.title} · Eliminada</span> : <Link to={ROUTES.routeEdit(route._id)}>{route.title}</Link>;
  return <section className="route-calendar" aria-label="Calendario de rutas">
    <div className="calendar-toolbar"><h3 aria-live="polite">{monthLabel}</h3><div>
      <button className="button button-ghost button-small" type="button" aria-label="Mes anterior" disabled={month <= '1900-01'} onClick={() => onMonthChange(shiftCalendarMonth(month, -1))}>←</button>
      <button className="button button-ghost button-small" type="button" onClick={() => onMonthChange(currentCalendarMonth())}>Hoy</button>
      <button className="button button-ghost button-small" type="button" aria-label="Mes siguiente" disabled={month >= '2200-12'} onClick={() => onMonthChange(shiftCalendarMonth(month, 1))}>→</button>
    </div></div>
    <p className="muted calendar-note">Fechas de salida en horario de Madrid. Selecciona una ruta para editarla.</p>
    <div className="calendar-scroll" tabIndex={0} aria-label="Calendario mensual; desplázate horizontalmente en pantallas pequeñas">
      <div className="calendar-grid">
        {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
        {days.map((day) => <div key={day.key} className={'calendar-day' + (!day.inMonth ? ' calendar-day-outside' : '') + (day.key === calendarDateKey(new Date()) ? ' calendar-today' : '')}>
          <time dateTime={day.key}>{day.number}</time>
          {(dated.get(day.key) || []).sort((a, b) => new Date(a.startAt) - new Date(b.startAt)).map((route) => <article key={route._id} className={'calendar-event status-' + getRouteStatus(route.status).replace(' ', '-') + (route.deletedAt ? ' calendar-event-deleted' : '')}>
            <span>{time(route.startAt)} · {getRouteStatus(route.status)}</span>{title(route)}
          </article>)}
        </div>)}
      </div>
    </div>
    {undated.length > 0 && <div className="calendar-undated"><h3>Sin fecha de salida ({undated.length})</h3><ul>{undated.map((route) => <li key={route._id}>{title(route)}</li>)}</ul></div>}
  </section>;
}
