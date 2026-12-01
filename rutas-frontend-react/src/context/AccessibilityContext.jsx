import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import useAuth from '../hooks/useAuth';
import { getAccessToken } from '../utils/authSession.js';
import { ACCESSIBILITY_DEFAULTS, ACCESSIBILITY_KEY, applyAccessibility, readAccessibility, sanitizeAccessibility } from '../utils/accessibility.js';

const AccessibilityContext = createContext(null);
export function AccessibilityProvider({ children }) {
  const { profile, loading, loggingOut, updateProfile } = useAuth();
  const token = getAccessToken();
  const owner = profile?._id && token ? token : null;
  const disabled = loading || Boolean(token && !profile) || loggingOut;
  const [state, setState] = useState(() => ({ owner: null, settings: readAccessibility() }));
  const [saveState, setSaveState] = useState({ owner: null, status: '', error: '' });
  const session = useRef(null);
  const settings = state.owner === owner ? state.settings : owner ? sanitizeAccessibility(profile.accessibility) : readAccessibility();
  const currentSettings = useRef(settings);
  currentSettings.current = settings;

  useLayoutEffect(() => {
    const scope = { owner, controller: new AbortController(), version: 0 };
    session.current = scope;
    setState({ owner, settings: owner ? sanitizeAccessibility(profile.accessibility) : readAccessibility() });
    setSaveState({ owner, status: '', error: '' });
    return () => scope.controller.abort();
    // Hidrata al cambiar de sesión; una respuesta de guardado no debe sobrescribir cambios más recientes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner]);

  useLayoutEffect(() => { applyAccessibility(settings); }, [settings]);

  function persist(next) {
    const scope = session.current;
    if (!scope || scope.owner !== owner || scope.controller.signal.aborted) return;
    const version = ++scope.version;
    setSaveState({ owner, status: 'saving', error: '' });
    updateProfile({ accessibility: next }, { signal: scope.controller.signal })
      .then(() => {
        if (!scope.controller.signal.aborted && scope.version === version) setSaveState({ owner, status: 'saved', error: '' });
      })
      .catch((error) => {
        if (!scope.controller.signal.aborted && scope.version === version) {
          setSaveState({ owner, status: 'error', error: error.message || 'No se pudieron guardar los ajustes en tu cuenta.' });
        }
      });
  }

  function updateSettings(updates) {
    if (disabled) return;
    const next = sanitizeAccessibility({ ...currentSettings.current, ...updates });
    currentSettings.current = next;
    setState({ owner, settings: next });
    if (owner) persist(next);
    else {
      try { localStorage.setItem(ACCESSIBILITY_KEY, JSON.stringify(next)); } catch { /* Los ajustes de invitado siguen disponibles en memoria. */ }
    }
  }

  const ownSaveState = saveState.owner === owner ? saveState : { status: '', error: '' };
  return <AccessibilityContext.Provider value={{
    settings, updateSettings, reset: () => updateSettings({ ...ACCESSIBILITY_DEFAULTS }),
    authenticated: Boolean(owner), loading: disabled, saving: ownSaveState.status === 'saving',
    saved: ownSaveState.status === 'saved', error: ownSaveState.error,
    retry: () => { if (owner && !disabled) persist(currentSettings.current); }
  }}>{children}</AccessibilityContext.Provider>;
}
export const useAccessibility = () => useContext(AccessibilityContext);
