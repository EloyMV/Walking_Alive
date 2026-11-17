import { getAccessToken, setAccessToken } from '../utils/authSession.js';

export const bearerTokenInterceptor = {
  request({ authenticated = true, headers, ...options } = {}) {
    const token = authenticated ? getAccessToken() : null;
    const requestHeaders = new Headers(headers);
    if (!requestHeaders.has('Content-Type')) requestHeaders.set('Content-Type', 'application/json');
    if (token) requestHeaders.set('Authorization', `Bearer ${token}`);
    else requestHeaders.delete('Authorization');
    return { token, options: { ...options, headers: requestHeaders } };
  },

  response(response, requestToken) {
    // Una respuesta de una sesión anterior no debe cerrar una sesión nueva.
    if (response.status === 401 && requestToken && getAccessToken() === requestToken) setAccessToken(null);
    return response;
  }
};
