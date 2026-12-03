import './chat.css';
import { useEffect, useId, useRef, useState } from 'react';
import useRouteChat from './useRouteChat';
import ErrorState from '../../components/ErrorState';

const suggestions = ['¿Qué incluye esta variante?', '¿Cuánto dura y qué dificultad tiene?', '¿Dónde es el punto de encuentro?'];
const maxLength = 1000;

export default function RouteChat({ product, variantId, variantName, currency }) {
  const [question, setQuestion] = useState('');
  const inputId = useId();
  const { messages, pendingMessage, failedMessage, loading, error, ask, clear } = useRouteChat({ slug: product.slug, variantId, currency });
  const log = useRef(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length, pendingMessage, loading]);

  async function send(value) {
    if (loading || !value.trim()) return;
    if (await ask(value)) {
      // Preserve anything written while the previous question was being answered.
      setQuestion((current) => current.trim() === value.trim() ? '' : current);
    }
  }

  return <section className="route-assistant route-chat card" aria-labelledby="route-chat-title">
    <header className="assistant-heading"><div><p className="eyebrow">RESUELVE TUS DUDAS</p><h2 id="route-chat-title">Pregunta sobre esta ruta</h2></div><svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M27 15a11 11 0 0 1-11 11H6l-4 4V15A13 13 0 0 1 15 2a12 12 0 0 1 12 13Z" /><path d="M9 11h12M9 17h8" /></svg></header>
    <p className="assistant-intro">Consulta los datos de <strong>{product.title}</strong>. La opción actual es <strong>{variantName}</strong>; el chat se reinicia al cambiar de variante.</p>
    <div className="chat-suggestions" aria-label="Preguntas sugeridas">{suggestions.map((text) => <button type="button" key={text} disabled={loading} onClick={() => send(text)}>{text}</button>)}</div>
    <div ref={log} className="chat-log" role="log" aria-label="Conversación sobre la ruta" aria-live="polite" aria-relevant="additions" tabIndex={0}>
      {!messages.length && !pendingMessage && <p className="chat-empty">Escribe tu pregunta o elige una sugerencia. Puedo ayudarte con los datos de esta ruta y sus variantes.</p>}
      {messages.map(({ id, role, content }) => <div className={'chat-message chat-message-' + role} key={id}><span>{role === 'user' ? 'Tú' : 'Asistente'}</span><p>{content}</p></div>)}
      {pendingMessage && <div className="chat-message chat-message-user"><span>Tú</span><p>{pendingMessage}</p></div>}
      {loading && <p className="chat-thinking" role="status">Consultando la información de la ruta…</p>}
    </div>
    {error && <ErrorState message={error} onRetry={failedMessage ? () => send(failedMessage) : undefined} />}
    <form className="chat-composer" aria-label="Enviar una pregunta sobre la ruta" onSubmit={(event) => { event.preventDefault(); send(question); }}>
      <label htmlFor={inputId}>Tu pregunta</label>
      <div className="chat-composer-input">
        <textarea id={inputId} value={question} rows={2} maxLength={maxLength} required placeholder="¿Qué te gustaría saber de esta ruta?" aria-describedby={inputId + '-hint ' + inputId + '-count'} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            if (!loading && question.trim()) event.currentTarget.form.requestSubmit();
          }
        }} />
        <button className="button chat-send" type="submit" disabled={loading || !question.trim()}>
          <span>{loading ? 'Respondiendo…' : 'Enviar'}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 3-7 18-4-7-7-4 18-7ZM10 14 21 3" /></svg>
        </button>
      </div>
      <div className="chat-composer-help"><span id={inputId + '-hint'}>Enter para enviar · Mayús + Enter para otra línea</span><span id={inputId + '-count'}>{question.length}/{maxLength}</span></div>
    </form>
    <div className="chat-actions"><button type="button" className="button button-ghost button-small" disabled={!messages.length && !loading && !error && !question} onClick={() => { clear(); setQuestion(''); }}>Borrar conversación</button><small>Respuestas basadas en la información de esta ruta.</small></div>
  </section>;
}
