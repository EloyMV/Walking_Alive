import { z } from 'zod';
import { fetchJson } from '../utils/http.js';
import { AppError } from '../utils/appError.js';
import { WEATHER_TIMEZONE } from '../utils/weatherDates.js';

const number = z.number().finite().nullable();
const dailySchema = z.object({
  daily: z.object({
    time: z.array(z.string()).length(1),
    weather_code: z.array(number).length(1),
    temperature_2m_min: z.array(number).length(1),
    temperature_2m_max: z.array(number).length(1),
    precipitation_probability_max: z.array(number).length(1),
    precipitation_sum: z.array(number).length(1),
    wind_speed_10m_max: z.array(number).length(1),
    wind_gusts_10m_max: z.array(number).length(1),
    uv_index_max: z.array(number).length(1)
  })
});

export function createWeatherRepository(fetchImpl = fetch) {
  return {
    async getForecast({ latitude, longitude, date }) {
      const params = new URLSearchParams({
        latitude: String(latitude), longitude: String(longitude),
        start_date: date, end_date: date, timezone: WEATHER_TIMEZONE,
        temperature_unit: 'celsius', wind_speed_unit: 'kmh', precipitation_unit: 'mm',
        daily: 'weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max'
      });
      const data = await fetchJson('https://api.open-meteo.com/v1/forecast?' + params, {}, {
        fetchImpl, timeoutMs: 10000, name: 'La previsión meteorológica', code: 'WEATHER_UNAVAILABLE'
      });
      const parsed = dailySchema.safeParse(data);
      if (!parsed.success || parsed.data.daily.time[0] !== date) {
        throw new AppError('No se recibió una previsión válida para ese día.', 502, 'WEATHER_UNAVAILABLE');
      }
      const daily = parsed.data.daily;
      const result = {
        date, timezone: WEATHER_TIMEZONE,
        weatherCode: daily.weather_code[0],
        minTemperatureC: daily.temperature_2m_min[0], maxTemperatureC: daily.temperature_2m_max[0],
        precipitationProbability: daily.precipitation_probability_max[0], precipitationMm: daily.precipitation_sum[0],
        maxWindKmh: daily.wind_speed_10m_max[0], maxGustKmh: daily.wind_gusts_10m_max[0], maxUvIndex: daily.uv_index_max[0],
        source: { name: 'Open-Meteo', url: 'https://open-meteo.com/' }
      };
      if (Object.values(result).filter((value) => typeof value === 'number').length === 0) {
        throw new AppError('Todavía no hay datos de previsión para ese día.', 502, 'WEATHER_UNAVAILABLE');
      }
      return result;
    }
  };
}
