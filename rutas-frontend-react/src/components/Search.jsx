import { useEffect, useId, useState } from 'react';

export default function Search({ value = '', onSearch, placeholder = 'Nombre, lugar o tipo de aventura…', label = 'Buscar rutas', busy = false }) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <form className="catalog-search" role="search" onSubmit={(event) => { event.preventDefault(); onSearch(draft.trim()); }}>
    <label className="visually-hidden" htmlFor={id}>{label}</label>
    <span className="catalog-search-icon" aria-hidden="true">⌕</span>
    <input id={id} type="search" name="q" placeholder={placeholder} value={draft} maxLength={120} onChange={(event) => setDraft(event.target.value)} />
    <button type="submit" className="button" aria-label={label}>{busy ? 'Buscando…' : 'Buscar rutas'} <span aria-hidden="true">↗</span></button>
  </form>;
}
