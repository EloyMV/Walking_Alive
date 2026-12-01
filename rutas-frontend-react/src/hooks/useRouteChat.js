import { useEffect, useRef, useState } from 'react';
import useAiRequest from './useAiRequest';
import { chatService } from '../services/chatService.js';

export default function useRouteChat({ slug, variantId, currency }) {
  const request = useAiRequest();
  const [messages, setMessages] = useState([]);
  const [pendingMessage, setPendingMessage] = useState('');
  const generation = useRef(0);
  const busy = useRef(false);
  useEffect(() => () => { generation.current++; }, []);
  function clear() {
    generation.current++;
    busy.current = false;
    request.reset();
    setMessages([]);
    setPendingMessage('');
  }
  async function ask(value) {
    const message = value.trim();
    if (!message || message.length > 1000 || busy.current) return false;
    busy.current = true;
    const current = ++generation.current;
    setPendingMessage(message);
    const history = messages.slice(-8).map(({ role, content }) => ({ role, content: content.slice(0, 1500) }));
    const result = await request.run((signal) => chatService.ask(slug, { message, history, variantId, currency }, { signal }));
    if (current !== generation.current) return false;
    busy.current = false;
    setPendingMessage('');
    if (!result) return false;
    setMessages((previous) => [...previous, { id: current + '-user', role: 'user', content: message }, { id: current + '-assistant', role: 'assistant', content: result.answer }].slice(-20));
    return true;
  }
  return { messages, pendingMessage, loading: request.loading, error: request.error, ask, clear };
}
