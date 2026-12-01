import useAiRequest from './useAiRequest';
import { recommendationService } from '../services/recommendationService.js';

export default function useRecommendations({ slug, currency }) {
  const request = useAiRequest();
  return {
    ...request,
    recommend: (preferences) => request.run((signal) => recommendationService.recommend(slug, preferences, currency, { signal }))
  };
}
