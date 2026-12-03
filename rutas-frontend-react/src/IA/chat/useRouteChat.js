import { useEffect, useRef, useState } from 'react';
import useAiRequest from '../useAiRequest';
import { chatService } from './chatService.js';

export default function useRouteChat({ slug, variantId, currency }) {
  const request = useAiRequest();
  const [messages, setMessages] = useState([]);
  const [pendingMessage, setPendingMessage] = useState('');
  const [failedMessage, setFailedMessage] = useState('');
  const generation = useRef(0);
  const busy = useRef(false);
  useEffect(() => () => { generation.current++; }, []);
  function clear() {
    generation.current++;
    busy.current = false;
    request.reset();
    setMessages([]);
    setFailedMessage('');
    setPendingMessage('');
  }
  async function ask(value) {
    const message = value.trim();
    if (!message || message.length > 1000 || busy.current) return false;
    busy.current = true;
    const current = ++generation.current;
    setPendingMessage(message);
    setFailedMessage('');
    const history = messages.slice(-8).map(({ role, content }) => ({ role, content: content.slice(0, 1500) }));
    const result = await request.run((signal) => chatService.ask(slug, { message, history, variantId, currency }, { signal }));
    if (current !== generation.current) return false;
    busy.current = false;
    setPendingMessage('');
    if (!result) {
      setFailedMessage(message);
      return false;
    }
    setMessages((previous) => [...previous, { id: current + '-user', role: 'user', content: message }, { id: current + '-assistant', role: 'assistant', content: result.answer }].slice(-20));
    return true;
  }
  return { messages, pendingMessage, failedMessage, loading: request.loading, error: request.error, ask, clear };
}
