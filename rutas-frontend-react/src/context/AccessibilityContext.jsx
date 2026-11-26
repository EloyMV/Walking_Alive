import { createContext, useContext, useEffect, useState } from 'react';
import { ACCESSIBILITY_DEFAULTS, ACCESSIBILITY_KEY, applyAccessibility, readAccessibility, sanitizeAccessibility } from '../utils/accessibility.js';

const AccessibilityContext = createContext(null);
export function AccessibilityProvider({ children }) {
  const [settings, setSettings] = useState(readAccessibility);
  useEffect(() => {
    const apply = () => applyAccessibility(settings);
    apply();
    try { localStorage.setItem(ACCESSIBILITY_KEY, JSON.stringify(settings)); } catch { /* Los ajustes siguen disponibles en memoria. */ }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings]);
  const updateSettings = (updates) => setSettings((current) => sanitizeAccessibility({ ...current, ...updates }));
  return <AccessibilityContext.Provider value={{ settings, updateSettings, reset: () => setSettings({ ...ACCESSIBILITY_DEFAULTS }) }}>{children}</AccessibilityContext.Provider>;
}
export const useAccessibility = () => useContext(AccessibilityContext);
