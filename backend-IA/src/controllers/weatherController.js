import { weatherBody, weatherParams } from '../validators/weatherSchemas.js';
import { AppError } from '../utils/appError.js';

export function createWeatherController(service) {
  return async (req, res, next) => {
    try {
      if (Object.keys(req.query).length) throw new AppError('Esta consulta no admite parámetros adicionales en la URL.', 400, 'VALIDATION_ERROR');
      const { slug } = weatherParams.parse(req.params);
      const body = weatherBody.parse(req.body);
      const result = await service.getRouteWeather(slug, body);
      res.set('Cache-Control', 'no-store').json(result);
    } catch (error) { next(error); }
  };
}
