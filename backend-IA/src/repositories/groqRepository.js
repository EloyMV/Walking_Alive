import { fetchJson } from '../utils/http.js';
import { AppError } from '../utils/appError.js';

export function createGroqRepository(config, fetchImpl = fetch) {
  return {
    async complete(payload) {
      const result = await fetchJson('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + config.groqApiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: config.groqModel, temperature: 0.2, max_completion_tokens: 1800, ...payload })
      }, { fetchImpl, timeoutMs: 15000, name: 'El asistente', code: 'AI_UNAVAILABLE' });
      const choice = result?.choices?.[0];
      if (!choice?.message || !['stop', 'tool_calls'].includes(choice.finish_reason)) {
        throw new AppError('El asistente no pudo completar el resumen.', 502, 'AI_UNAVAILABLE');
      }
      return choice.message;
    }
  };
}
