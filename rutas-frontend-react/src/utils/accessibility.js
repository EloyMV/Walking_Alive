export const ACCESSIBILITY_KEY = 'walkingalive.accessibility';
export const ACCESSIBILITY_DEFAULTS = { theme: 'light', fontScale: 1, vision: 'standard' };
export function sanitizeAccessibility(value) {
  const input = value && typeof value === 'object' ? value : {};
  const font = Number(input.fontScale);
  return {
    theme: ['light', 'dark', 'system'].includes(input.theme) ? input.theme : 'light',
    fontScale: Number.isFinite(font) && font >= .9 && font <= 1.5 ? Math.round(font * 100) / 100 : 1,
    vision: ['standard', 'protanopia', 'deuteranopia', 'tritanopia', 'contrast'].includes(input.vision) ? input.vision : 'standard'
  };
}
export function readAccessibility() {
  try { return sanitizeAccessibility(JSON.parse(globalThis.localStorage?.getItem(ACCESSIBILITY_KEY) || '{}')); }
  catch { return { ...ACCESSIBILITY_DEFAULTS }; }
}
export function applyAccessibility(settings) {
  if (typeof document === 'undefined') return;
  const systemDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = settings.theme === 'system' ? systemDark ? 'dark' : 'light' : settings.theme;
  document.documentElement.dataset.vision = settings.vision;
  document.documentElement.dataset.largeText = settings.fontScale >= 1.3 ? 'true' : 'false';
  document.documentElement.style.fontSize = settings.fontScale * 100 + '%';
}
