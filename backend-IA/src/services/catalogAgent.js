import { AppError } from '../utils/appError.js';

// Una sola herramienta de lectura, dos rondas como máximo y argumentos vacíos validados.
export function createCatalogAgent(groq) {
  return {
    async run({ prompt, messages, toolName, toolDescription, context, json = false }) {
      const tools = [{
        type: 'function',
        function: {
          name: toolName, description: toolDescription,
          parameters: { type: 'object', properties: {}, required: [], additionalProperties: false }
        }
      }];
      const initial = [{ role: 'system', content: prompt }, ...messages];
      const first = await groq.complete({
        messages: initial, tools, parallel_tool_calls: false,
        tool_choice: { type: 'function', function: { name: toolName } }
      });
      const calls = first.tool_calls;
      let args;
      try { args = JSON.parse(calls?.[0]?.function?.arguments); } catch { /* Se valida debajo. */ }
      if (!Array.isArray(calls) || calls.length !== 1 || calls[0].function?.name !== toolName ||
          typeof calls[0].id !== 'string' || !calls[0].id || !args || Array.isArray(args) ||
          typeof args !== 'object' || Object.keys(args).length !== 0) {
        throw new AppError('El asistente no pudo consultar la información de la ruta.', 502, 'AI_UNAVAILABLE');
      }
      const answer = await groq.complete({
        messages: [...initial,
          { role: 'assistant', content: first.content || null, tool_calls: calls },
          { role: 'tool', tool_call_id: calls[0].id, content: JSON.stringify(context) },
          { role: 'user', content: 'La consulta ya está completada. Responde ahora usando únicamente esos datos, sin llamar a más herramientas.' }
        ], tools, tool_choice: 'none', ...(json ? { response_format: { type: 'json_object' } } : {})
      });
      if (answer.tool_calls?.length || typeof answer.content !== 'string' || !answer.content.trim() || answer.content.length > 4000) {
        throw new AppError('El asistente no pudo completar la respuesta.', 502, 'AI_UNAVAILABLE');
      }
      return answer.content.trim();
    }
  };
}
