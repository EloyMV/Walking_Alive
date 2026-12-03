import './weather.css';
import { useState } from 'react';
import useWeather from './useWeather';
import ErrorState from '../../components/ErrorState';
import { calendarDateKey } from '../../utils/routeCalendar.js';
import { formatWeatherDay, formatWeatherValue, initialWeatherDate, weatherDateRange, weatherDescription } from './weatherFormat.js';

export default function RouteWeather({ product, variantId, currency }) {
  const [date, setDate] = useState(() => initialWeatherDate(product.startAt));
  const { data, loading, error, consult, reset } = useWeather({ slug: product.slug, variantId, currency });
  const range = weatherDateRange();
  const scheduled = calendarDateKey(product.startAt);
  const outsideSchedule = scheduled && (scheduled < range.min || scheduled > range.max);
  const coordinates = product.locationId;
  const hasCoordinates = Number.isFinite(coordinates?.latitude) && Number.isFinite(coordinates?.longitude);
  const forecast = data?.status === 'available' ? data.forecast : null;
  return <section className="route-weather card" aria-labelledby="route-weather-title" aria-busy={loading}>
    <header className="weather-heading">
      <div><p className="eyebrow">PREPARA TU SALIDA</p><h2 id="route-weather-title">El tiempo en tu ruta</h2></div>
      <svg className="weather-heading-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="18" cy="17" r="7" /><path d="M18 3v4M18 27v4M4 17h4M28 17h4M8 7l3 3M25 24l3 3M8 27l3-3M25 10l3-3M18 39h20a7 7 0 0 0 0-14 10 10 0 0 0-18-1 8 8 0 0 0-2 15Z" /></svg>
    </header>
    <p className="muted">Consulta la previsión de {coordinates?.name || product.location || 'este destino'} y prepara tu salida con ayuda del asistente.</p>
    {!hasCoordinates ? <p className="weather-notice" role="status">Este destino todavía no tiene coordenadas para consultar el tiempo.</p> : <>
      {outsideSchedule && <p className="weather-notice">La salida está programada para el {formatWeatherDay(scheduled)}, fuera del periodo de previsión. Puedes consultar otro día dentro de las próximas dos semanas.</p>}
      <form className="weather-form" onSubmit={(event) => { event.preventDefault(); consult(date); }}>
        <label className="catalog-field"><span>Día de consulta</span><input type="date" min={range.min} max={range.max} required value={date} onChange={(event) => { reset(); setDate(event.target.value); }} /></label>
        <button type="submit" className="button" disabled={loading || !date}>{loading ? 'Consultando el tiempo…' : 'Consultar previsión'}</button>
      </form>
      <p className="weather-period muted">Previsión diaria hasta el {formatWeatherDay(range.max)}. Horario de Madrid.</p>
      {loading && <p role="status" className="weather-loading">Consultando la previsión y preparando el resumen…</p>}
      {error && <ErrorState message={error} onRetry={() => consult(date)} />}
      {data?.status === 'unavailable' && <p role="status" className="weather-notice">{data.message}</p>}
      {forecast && <div className="weather-result">
        <div className="weather-result-heading"><div><p className="eyebrow">{formatWeatherDay(data.date)}</p><h3>{weatherDescription(forecast.weatherCode)}</h3></div><span className="weather-temperature">{formatWeatherValue(forecast.maxTemperatureC, '°C')}<small>máxima del día</small></span></div>
        <dl className="weather-metrics">
          {[['Mínima', formatWeatherValue(forecast.minTemperatureC, '°C')], ['Probabilidad de lluvia', formatWeatherValue(forecast.precipitationProbability, '%')], ['Precipitación', formatWeatherValue(forecast.precipitationMm, 'mm')], ['Viento máximo', formatWeatherValue(forecast.maxWindKmh, 'km/h')], ['Rachas máximas', formatWeatherValue(forecast.maxGustKmh, 'km/h')], ['Índice UV máximo', formatWeatherValue(forecast.maxUvIndex, '')]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {data.analysis?.status === 'available' ? <div className="weather-summary"><h3>Análisis completo</h3><p>{data.analysis.text}</p></div> : <p className="weather-notice" role="status">El resumen del asistente no está disponible en este momento. Puedes consultar los datos de la previsión.</p>}
        <p className="weather-source">Fuente: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>. Consulta del {new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' }).format(new Date(data.fetchedAt))}.</p>
        <p className="weather-period muted">Previsión del destino; las condiciones pueden variar a lo largo del recorrido. Revisa la previsión y los avisos oficiales antes de salir.</p>
      </div>}
    </>}
  </section>;
}
