import { z } from 'zod';
import { WEATHER_PROMPT } from '../prompts/weatherPrompt.js';
import { AppError } from '../utils/appError.js';

export function createWeatherAgent(groq) {
  return {
    async explain(context, getForecast) {
      const tools = [{
        type: 'function',
        function: {
          name: 'get_route_weather',
          description: 'Consulta Open-Meteo para la ruta actual y la fecha seleccionada. Las coordenadas están fijadas por el servidor.',
          parameters: {
            type: 'object', additionalProperties: false,
            properties: { date: { type: 'string', enum: [context.date] } }, required: ['date']
          }
        }
      }];
      const messages = [
        { role: 'system', content: WEATHER_PROMPT },
        { role: 'user', content: 'Explica el tiempo para esta salida. Contexto de solo lectura:\n' + JSON.stringify(context) }
      ];
      const first = await groq.complete({
        messages, tools, tool_choice: { type: 'function', function: { name: 'get_route_weather' } },
        parallel_tool_calls: false
      });
      const calls = first.tool_calls;
      if (!Array.isArray(calls) || calls.length !== 1 || calls[0].function?.name !== 'get_route_weather' || !calls[0].id) {
        throw new AppError('El asistente no solicitó una previsión válida.', 502, 'AI_UNAVAILABLE');
      }
      let args;
      try { args = JSON.parse(calls[0].function.arguments); } catch {
        throw new AppError('El asistente no solicitó una previsión válida.', 502, 'AI_UNAVAILABLE');
      }
      if (!z.object({ date: z.literal(context.date) }).strict().safeParse(args).success) {
        throw new AppError('El asistente intentó cambiar la consulta meteorológica.', 502, 'AI_UNAVAILABLE');
      }
      const forecast = await getForecast();
      const answer = await groq.complete({
        messages: [...messages,
          { role: 'assistant', content: first.content || null, tool_calls: calls },
          { role: 'tool', tool_call_id: calls[0].id, content: JSON.stringify(forecast) },
          { role: 'user', content: 'La consulta ya está completada. Resume ahora estos datos sin llamar a herramientas.' }
        ], tools, tool_choice: 'none'
      });
      if (answer.tool_calls?.length || typeof answer.content !== 'string' || !answer.content.trim() || answer.content.length > 6000) {
        throw new AppError('El asistente no pudo completar el resumen.', 502, 'AI_UNAVAILABLE');
      }
      return answer.content.trim();
    }
  };
}
