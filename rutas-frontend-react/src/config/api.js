// Un único punto de entrada para la API de negocio y los cuatro asistentes.
export const API_URL = (import.meta.env?.VITE_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');
export const AI_API_URL = API_URL + '/ai';
