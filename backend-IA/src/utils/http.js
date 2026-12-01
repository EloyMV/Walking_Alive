import { AppError } from './appError.js';

// Nunca devolvemos el cuerpo de un proveedor: puede incluir datos internos.
export async function fetchJson(url, options, { fetchImpl = fetch, timeoutMs = 10000, name, code }) {
  try {
    const response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) {
      if (name === 'Catálogo' && response.status === 404) throw new AppError('Esta ruta no está disponible.', 404, 'ROUTE_NOT_FOUND');
      throw new AppError(name + ' no está disponible temporalmente.', 502, code);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(name + ' no está disponible temporalmente. Inténtalo de nuevo.', 502, code);
  }
}
