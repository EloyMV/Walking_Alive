import { useEffect, useState } from 'react';
import { rangeError } from '../utils/shopFilters.js';
import { priceSliderBounds, sliderPriceChange } from '../utils/priceRange.js';
import { formatPrice } from '../utils/shopFormat.js';

export default function PriceRangeFilter({ minPrice, maxPrice, priceRange, currency, onChange }) {
  const [prices, setPrices] = useState({ minPrice, maxPrice });
  const [error, setError] = useState('');
  const appliedKey = JSON.stringify([minPrice, maxPrice]);
  const draftKey = JSON.stringify([prices.minPrice, prices.maxPrice]);
  const bounds = priceSliderBounds(priceRange);

  useEffect(() => {
    const [minPrice, maxPrice] = JSON.parse(appliedKey);
    setPrices({ minPrice, maxPrice });
    setError('');
  }, [appliedKey]);

  useEffect(() => {
    if (draftKey === appliedKey) return;
    const [minPrice, maxPrice] = JSON.parse(draftKey);
    const next = { minPrice, maxPrice };
    if (rangeError(next)) return;
    const timer = setTimeout(() => onChange(next), 350);
    return () => clearTimeout(timer);
  }, [draftKey, appliedKey, onChange]);

  function change(next) {
    setPrices(next);
    setError(rangeError(next));
  }
  const clamp = (value) => Math.min(bounds.max, Math.max(bounds.min, value));
  const low = clamp(prices.minPrice === '' ? bounds.min : Number(prices.minPrice) || 0);
  const high = clamp(prices.maxPrice === '' ? bounds.max : Number(prices.maxPrice) || 0);
  const span = bounds.max - bounds.min;
  const start = span ? (low - bounds.min) / span * 100 : 0;
  const end = span ? (high - bounds.min) / span * 100 : 100;
  let symbol = currency;
  try { symbol = new Intl.NumberFormat('es-ES', { style: 'currency', currency }).formatToParts(0).find((part) => part.type === 'currency')?.value || currency; }
  catch { /* La URL inválida muestra el error del catálogo sin romper el formulario. */ }

  return <details className="price-filter" open>
    <summary>Precio <span aria-hidden="true">⌃</span></summary>
    <div className="price-slider" style={{ '--range-start': start + '%', '--range-end': end + '%' }}>
      <div className="price-slider-track" aria-hidden="true" />
      <input type="range" className={'price-range-input price-range-min' + (low >= high ? ' price-range-front' : '')} min={bounds.min} max={bounds.max} step="0.01" value={low} disabled={bounds.disabled} aria-label="Precio mínimo" aria-valuetext={formatPrice(low, currency)} onChange={(event) => change(sliderPriceChange('min', event.target.value, prices, bounds))} />
      <input type="range" className="price-range-input price-range-max" min={bounds.min} max={bounds.max} step="0.01" value={high} disabled={bounds.disabled} aria-label="Precio máximo" aria-valuetext={formatPrice(high, currency)} onChange={(event) => change(sliderPriceChange('max', event.target.value, prices, bounds))} />
    </div>
    <form className="price-number-fields" onSubmit={(event) => { event.preventDefault(); const message = rangeError(prices); setError(message); if (!message) onChange(prices); }}>
      <label><span className="visually-hidden">Importe mínimo</span><input name="minPrice" type="number" min="0" step="0.01" placeholder={String(bounds.min)} value={prices.minPrice} aria-label="Importe mínimo" onChange={(event) => change({ ...prices, minPrice: event.target.value })} /><span aria-hidden="true">{symbol}</span></label>
      <span aria-hidden="true">–</span>
      <label><span className="visually-hidden">Importe máximo</span><input name="maxPrice" type="number" min="0" step="0.01" placeholder={String(bounds.max)} value={prices.maxPrice} aria-label="Importe máximo" onChange={(event) => change({ ...prices, maxPrice: event.target.value })} /><span aria-hidden="true">{symbol}</span></label>
      <button type="submit" className="visually-hidden">Aplicar precio</button>
    </form>
    {error && <p className="field-error" role="alert">{error}</p>}
    <p className="catalog-filter-note">{priceRange?.min == null ? 'No hay precios disponibles con estos filtros.' : 'Arrastra los extremos o introduce un importe. El precio se aplica automáticamente.'}</p>
  </details>;
}
