import { assistantParams, recommendationBody, chatBody, mapsBody } from '../validators/assistantSchemas.js';
import { AppError } from '../utils/appError.js';

function controller(schema, execute) {
  return async (req, res, next) => {
    try {
      if (Object.keys(req.query).length) throw new AppError('No se admiten parámetros adicionales en la URL.', 400, 'VALIDATION_ERROR');
      const { slug } = assistantParams.parse(req.params);
      const body = schema.parse(req.body);
      res.set('Cache-Control', 'no-store').json(await execute(slug, body));
    } catch (error) { next(error); }
  };
}
export const createRecommendationController = (service) => controller(recommendationBody, (slug, body) => service.recommend(slug, body));
export const createChatController = (service) => controller(chatBody, (slug, body) => service.ask(slug, body));

export const createMapsController = (service) => controller(mapsBody, (slug, body) => service.guide(slug, body));
