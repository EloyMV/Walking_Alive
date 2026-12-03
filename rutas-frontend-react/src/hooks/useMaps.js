import useAiRequest from './useAiRequest';
import { mapsService } from '../services/mapsService.js';

export default function useMaps({ slug, variantId, currency }) {
  const request = useAiRequest();
  return { ...request, consult: (travelMode) => request.run((signal) => mapsService.guide(slug, { variantId, currency, travelMode }, { signal })) };
}
