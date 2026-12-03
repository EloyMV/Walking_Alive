import { useEffect, useRef, useState } from 'react';

export default function useAiRequest() {
  const active = useRef(null);
  const [state, setState] = useState({ data: null, loading: false, error: '' });
  useEffect(() => () => active.current?.abort(), []);
  function reset() {
    active.current?.abort();
    setState({ data: null, loading: false, error: '' });
  }
  async function run(execute) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setState({ data: null, loading: true, error: '' });
    try {
      const data = await execute(controller.signal);
      if (controller.signal.aborted) return null;
      setState({ data, loading: false, error: '' });
      return data;
    } catch (error) {
      if (!controller.signal.aborted) setState({ data: null, loading: false, error: error.message });
      return null;
    }
  }
  return { ...state, run, reset };
}
