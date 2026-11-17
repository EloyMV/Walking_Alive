import { bearerTokenInterceptor } from '../interceptors/bearerTokenInterceptor.js';

const API_URL = (import.meta.env?.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

export async function request(path, options = {}) {
  const intercepted = bearerTokenInterceptor.request(options);
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, intercepted.options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No se pudo conectar con el servidor. Comprueba la conexión e inténtalo de nuevo.', { cause: error });
  }

  bearerTokenInterceptor.response(response, intercepted.token);
  if (!response.ok) {
    const responseBody = await response.text();
    let message = `Error ${response.status}`;
    if (responseBody) {
      try {
        const body = JSON.parse(responseBody);
        message = body.message || message;
      } catch {
        message = responseBody;
      }
    }
    const error = new Error(message, { cause: response.status });
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return null;
  return response.json();
}

export function createEntityApi(endpoint) {
  const path = `/${endpoint.replace(/^\/+|\/+$/g, '')}`;
  const recordPath = (id) => `${path}/${encodeURIComponent(id)}`;

  return {
    list: ({ includeDeleted = false } = {}) => request(`${path}${includeDeleted ? '?includeDeleted=true' : ''}`),
    get: (id) => request(recordPath(id)),
    create: (data) => request(path, { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(recordPath(id), { method: 'PATCH', body: JSON.stringify(data) }),
    changeActivation: (id, isActive) => request(`${recordPath(id)}/is-active`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    changeStatus: (id, status) => request(`${recordPath(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    restore: (id) => request(`${recordPath(id)}/restore`, { method: 'PATCH' }),
    remove: (id) => request(recordPath(id), { method: 'DELETE' })
  };
}

export const routesApi = createEntityApi('routes');
export const rolesApi = createEntityApi('roles');
export const categoriesApi = createEntityApi('categories');
export const locationsApi = createEntityApi('locations');
export const guidesApi = createEntityApi('guides');
export const usersApi = createEntityApi('users');
export const variantsApi = createEntityApi('variants');
