const storageKey = 'walkingalive.accessToken';
const listeners = new Set();
let token = null;
try { token = globalThis.sessionStorage?.getItem(storageKey) || null; } catch { /* Sesión en memoria si el almacenamiento está deshabilitado. */ }

export const getAccessToken = () => token;
export const setAccessToken = (value) => {
  token = value || null;
  try {
    if (token) globalThis.sessionStorage?.setItem(storageKey, token);
    else globalThis.sessionStorage?.removeItem(storageKey);
  } catch { /* La sesión en memoria sigue disponible. */ }
  listeners.forEach((listener) => listener());
};
export const subscribeSession = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
