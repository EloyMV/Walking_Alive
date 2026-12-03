const AI_API_URL = (import.meta.env?.VITE_AI_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

// Los asistentes son públicos: este cliente no utiliza el interceptor de sesión.
export async function aiRequest(path, body, { signal, errorMessage = 'No se pudo consultar al asistente. Inténtalo de nuevo en unos instantes.' } = {}) {
  let response;
  try {
    response = await fetch(AI_API_URL + path, {
      method: 'POST', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(50000)]) : AbortSignal.timeout(50000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body)
    });
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Consulta cancelada', 'AbortError');
    throw new Error(errorMessage, { cause: error });
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.message || errorMessage);
    error.status = response.status;
    error.code = result?.code;
    throw error;
  }
  if (!result || typeof result !== 'object') throw new Error('No se recibió una respuesta válida del asistente.');
  return result;
}
