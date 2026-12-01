import { createContext, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { authService } from '../services/authService';
import { profileService } from '../services/profileService';
import { getAccessToken, setAccessToken, subscribeSession } from '../utils/authSession';
import { isAdminProfile } from '../utils/authAccess';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const token = useSyncExternalStore(subscribeSession, getAccessToken, () => null);
  const [session, setSession] = useState({ token: null, profile: null });
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const logoutRequest = useRef(null);
  const profileUpdates = useRef(Promise.resolve());

  useEffect(() => {
    setError('');
    if (!token) { setSession({ token: null, profile: null }); setLogoutError(''); return; }
    const controller = new AbortController();
    profileService.get({ signal: controller.signal })
      .then((profile) => { if (!controller.signal.aborted && getAccessToken() === token) setSession({ token, profile }); })
      .catch((err) => {
        if (!controller.signal.aborted && getAccessToken() === token && err.status !== 401) setError(err.message || 'No se pudo comprobar la sesión.');
      });
    return () => controller.abort();
  }, [token, attempt]);

  const login = useCallback(async (identifier, password) => {
    const result = await authService.login(identifier, password);
    setError('');
    setLogoutError('');
    setSession({ token: result.token, profile: result.user });
    setAccessToken(result.token);
    return result.user;
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setSession({ token: null, profile: null });
    setError('');
    setLogoutError('');
  }, []);

  const logout = useCallback(() => {
    if (logoutRequest.current) return logoutRequest.current;
    const currentToken = getAccessToken();
    if (!currentToken) { clearSession(); return Promise.resolve(true); }
    setLoggingOut(true);
    setLogoutError('');
    const pending = (async () => {
      try {
        // Termina los cambios ya solicitados antes de revocar su JWT.
        await profileUpdates.current;
        if (getAccessToken() !== currentToken) return true;
        await authService.logout();
        if (getAccessToken() === currentToken) clearSession();
        return true;
      } catch (err) {
        if (err.status === 401) return true;
        if (getAccessToken() === currentToken) setLogoutError(err.message || 'No se pudo cerrar la sesión. Inténtalo de nuevo.');
        return false;
      } finally {
        setLoggingOut(false);
        logoutRequest.current = null;
      }
    })();
    logoutRequest.current = pending;
    return pending;
  }, [clearSession]);

  const refreshProfile = useCallback(() => { setError(''); setAttempt((value) => value + 1); }, []);

  const updateProfile = useCallback((data, options = {}) => {
    const currentToken = getAccessToken();
    // Serializa las escrituras para que los cambios rápidos no terminen guardándose al revés.
    const pending = profileUpdates.current.then(async () => {
      if (!currentToken || getAccessToken() !== currentToken || options.signal?.aborted) {
        throw new DOMException('La sesión ha cambiado.', 'AbortError');
      }
      const profile = await profileService.update(data, options);
      if (getAccessToken() === currentToken) setSession({ token: currentToken, profile });
      return profile;
    });
    profileUpdates.current = pending.then(() => undefined, () => undefined);
    return pending;
  }, []);

  useEffect(() => {
    if (!token) return;
    window.addEventListener('focus', refreshProfile);
    let timer;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const scheduleExpiry = () => {
        const remaining = payload.exp * 1000 - Date.now();
        if (!Number.isFinite(remaining)) return;
        if (remaining <= 0) clearSession();
        else timer = setTimeout(scheduleExpiry, Math.min(remaining, 2147483647));
      };
      scheduleExpiry();
    } catch { /* El backend valida el token al recuperar el perfil. */ }
    return () => { window.removeEventListener('focus', refreshProfile); clearTimeout(timer); };
  }, [token, refreshProfile, clearSession]);

  const profile = token && session.token === token ? session.profile : null;
  //
  const isAdmin = isAdminProfile(profile);
  //
  return <AuthContext.Provider value={{ profile, isAdmin, loading: Boolean(token && !profile && !error), error, login, logout, loggingOut, logoutError, refreshProfile, updateProfile }}>{children}</AuthContext.Provider>;
}
