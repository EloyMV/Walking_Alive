import './recommendations.css';
import { useState } from 'react';
import useRecommendations from './useRecommendations';
import Select from '../../components/Select';
import ErrorState from '../../components/ErrorState';
import { formatDistance, formatDuration, formatPrice } from '../../utils/shopFormat.js';

export default function RouteRecommendations({ product, currency, selectedVariantId, onSelect }) {
  const [preferences, setPreferences] = useState({ experience: 'beginner', maxPrice: '', maxDurationMinutes: '', transport: 'any' });
  const { data, loading, error, recommend, reset } = useRecommendations({ slug: product.slug, currency });
  function change(name, value) {
    reset();
    setPreferences((previous) => ({ ...previous, [name]: value }));
  }
  function submit() {
    recommend({
      experience: preferences.experience, transport: preferences.transport,
      ...(preferences.maxPrice !== '' ? { maxPrice: preferences.maxPrice } : {}),
      ...(preferences.maxDurationMinutes !== '' ? { maxDurationMinutes: Number(preferences.maxDurationMinutes) } : {})
    });
  }
  const chosen = data?.status === 'recommended' ? data.variant : null;
  return <section id="route-recommendations" className="route-assistant card" aria-labelledby="recommendations-title" aria-busy={loading}>
    <header className="assistant-heading"><div><p className="eyebrow">ENCUENTRA TU RITMO</p><h2 id="recommendations-title">Ayúdame a elegir</h2></div><svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m16 3 3.5 9.5L29 16l-9.5 3.5L16 29l-3.5-9.5L3 16l9.5-3.5L16 3ZM27 3v6M24 6h6" /></svg></header>
    <p className="assistant-intro">Cuéntame tus preferencias y te recomendaré una opción disponible de esta ruta.</p>
    <form className="assistant-preferences" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <Select label="Tu nivel" value={preferences.experience} onChange={(value) => change('experience', value)} options={[{ value: 'beginner', label: 'Principiante · fácil' }, { value: 'intermediate', label: 'Intermedio · hasta moderada' }, { value: 'advanced', label: 'Experimentado · cualquier dificultad' }]} />
      <Select label="Transporte" value={preferences.transport} onChange={(value) => change('transport', value)} options={[{ value: 'any', label: 'Indiferente' }, { value: 'included', label: 'Con transporte incluido' }, { value: 'not_included', label: 'Sin transporte' }]} />
      <label className="catalog-field"><span>Presupuesto máximo ({currency})</span><input name="budget" type="number" min="0" step="any" maxLength={34} placeholder="Sin límite" value={preferences.maxPrice} onChange={(event) => change('maxPrice', event.target.value)} /></label>
      <label className="catalog-field"><span>Duración máxima (minutos)</span><input name="duration" type="number" min="1" max="2880" step="1" placeholder="Sin límite" value={preferences.maxDurationMinutes} onChange={(event) => change('maxDurationMinutes', event.target.value)} /></label>
      <button type="submit" className="button" disabled={loading}>{loading ? 'Buscando la mejor opción…' : 'Recomendar una opción'}</button>
    </form>
    {loading && <p role="status" className="assistant-notice">El asistente está comparando las variantes disponibles…</p>}
    {error && <ErrorState message={error} onRetry={submit} />}
    {data?.status === 'no_match' && <p role="status" className="assistant-notice">{data.message}</p>}
    {chosen && <div className="recommendation-result" role="status">
      <p className="eyebrow">UNA OPCIÓN PARA TI</p><div className="recommendation-title"><h3>{chosen.name}</h3><strong>{formatPrice(chosen.price, chosen.currency)}</strong></div>
      <dl className="assistant-metrics"><div><dt>Distancia</dt><dd>{chosen.distanceKm == null ? 'No consta' : formatDistance(chosen.distanceKm)}</dd></div><div><dt>Duración</dt><dd>{formatDuration(chosen.durationMinutes)}</dd></div><div><dt>Dificultad</dt><dd>{chosen.difficulty || 'No consta'}</dd></div><div><dt>Transporte</dt><dd>{chosen.includesTransport == null ? 'No consta' : chosen.includesTransport ? 'Incluido' : 'Sin transporte'}</dd></div></dl>
      <p className="assistant-answer">{data.explanation}</p>
      <button type="button" className="button button-secondary" disabled={chosen.id === selectedVariantId} onClick={() => onSelect(chosen.id)}>{chosen.id === selectedVariantId ? 'Esta opción está seleccionada' : 'Elegir esta opción'}</button>
    </div>}
  </section>;
}
