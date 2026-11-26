export function priceSliderBounds(priceRange) {
  const available = priceRange?.min != null && priceRange?.max != null;
  const min = available ? Math.floor(Number(priceRange.min) * 100) / 100 : 0;
  const max = available ? Math.ceil(Number(priceRange.max) * 100) / 100 : 100;
  const valid = available && Number.isFinite(min) && Number.isFinite(max) && max >= min;
  return { min: valid ? min : 0, max: valid ? max : 100, disabled: !valid || min === max };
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
