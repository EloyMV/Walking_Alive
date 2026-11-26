export const formatPrice = (price, currency = 'EUR') => {
  if (price === undefined || price === null || price === '') return 'Precio no disponible';
  try { return new Intl.NumberFormat('es-ES', { style: 'currency', currency }).format(price); }
  catch { return String(price) + ' ' + currency; }
};
export const formatDistance = (distance) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(distance) + ' km';
export const formatDuration = (minutes) => {
  if (!minutes) return 'Duración por confirmar';
  const hours = Math.floor(minutes / 60);
  return [hours ? hours + ' h' : '', minutes % 60 ? minutes % 60 + ' min' : ''].filter(Boolean).join(' ');
};
export const formatRouteDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Por confirmar' : new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeStyle: 'short' }).format(date);
};
