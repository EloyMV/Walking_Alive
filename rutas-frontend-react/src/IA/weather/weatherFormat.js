import { calendarDateKey } from '../../utils/routeCalendar.js';

export function weatherDateRange(now = new Date()) {
  const min = calendarDateKey(now);
  const last = new Date(min + 'T12:00:00Z');
  last.setUTCDate(last.getUTCDate() + 15);
  return { min, max: last.toISOString().slice(0, 10) };
}
export function initialWeatherDate(startAt, now = new Date()) {
  const { min, max } = weatherDateRange(now);
  const scheduled = calendarDateKey(startAt);
  return scheduled ? scheduled >= min && scheduled <= max ? scheduled : '' : min;
}
export const formatWeatherValue = (value, unit) => typeof value === 'number' && Number.isFinite(value)
  ? new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(value) + ' ' + unit : 'Sin datos';
export const formatWeatherDay = (value) => new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'Europe/Madrid' }).format(new Date(value + 'T12:00:00Z'));
export function weatherDescription(code) {
  if (code === 0) return 'Cielo despejado';
  if ([1, 2].includes(code)) return 'Parcialmente nublado';
  if (code === 3) return 'Cielo cubierto';
  if ([45, 48].includes(code)) return 'Niebla';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Llovizna';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Lluvia';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Nieve';
  if ([95, 96, 99].includes(code)) return 'Tormentas';
  return 'Estado del cielo sin datos';
}
