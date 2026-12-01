export const WEATHER_TIMEZONE = 'Europe/Madrid';
export function dateKey(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-CA', {
    timeZone: WEATHER_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date);
}
export function isCalendarDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function forecastRange(now = new Date()) {
  const min = dateKey(now);
  const last = new Date(min + 'T12:00:00Z');
  last.setUTCDate(last.getUTCDate() + 15);
  return { min, max: last.toISOString().slice(0, 10), timezone: WEATHER_TIMEZONE };
}
