import { useEffect, useRef, useState } from 'react';
import { weatherService } from '../services/weatherService.js';

export default function useWeather({ slug, variantId, currency }) {
  const activeRequest = useRef(null);
  const [state, setState] = useState({ data: null, loading: false, error: '' });
  useEffect(() => () => activeRequest.current?.abort(), []);
  function reset() {
    activeRequest.current?.abort();
    setState({ data: null, loading: false, error: '' });
  }
  async function consult(date) {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setState({ data: null, loading: true, error: '' });
    try {
      const data = await weatherService.getRouteWeather(slug, { date, variantId, currency }, { signal: controller.signal });
      if (!controller.signal.aborted) setState({ data, loading: false, error: '' });
    } catch (error) {
      if (!controller.signal.aborted) setState({ data: null, loading: false, error: error.message });
    }
  }
  return { ...state, consult, reset };
}
