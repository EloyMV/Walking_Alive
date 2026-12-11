export function priceSliderBounds(priceRange) {
  const available = priceRange?.min != null && priceRange?.max != null;
  const min = available ? Number(priceRange.min) : 0;
  const max = available ? Number(priceRange.max) : 100;
  const valid = available && Number.isFinite(min) && Number.isFinite(max) && max >= min;
  if (!valid) return { min: 0, max: 100, disabled: true };
  if (min === max) return { min, max, disabled: true };
  // Expand to quarter-euro boundaries so the full catalogue remains reachable.
  return { min: Math.floor(min * 4) / 4, max: Math.ceil(max * 4) / 4, disabled: false };
}

export function sliderPriceChange(side, value, prices, bounds) {
  const number = (input, fallback) => input !== '' && Number.isFinite(Number(input)) ? Number(input) : fallback;
  const clamp = (input) => Math.min(bounds.max, Math.max(bounds.min, input));
  const low = clamp(number(prices.minPrice, bounds.min));
  const high = clamp(number(prices.maxPrice, bounds.max));
  const next = clamp(Number(value));
  if (side === 'min') {
    const min = Math.min(next, high);
    return { ...prices, minPrice: min === bounds.min ? '' : String(min) };
  }
  const max = Math.max(next, low);
  return { ...prices, maxPrice: max === bounds.max ? '' : String(max) };
}
