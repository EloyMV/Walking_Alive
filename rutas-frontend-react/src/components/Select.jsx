import { useId } from 'react';

export default function Select({ label, value, onChange, options, placeholder, disabled = false }) {
  const id = useId();
  return <label className="catalog-field" htmlFor={id}>
    <span>{label}</span>
    <span className="catalog-select-wrap">
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {value && !options.some((option) => option.value === value) && <option value={value}>Selección de la URL</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <span className="catalog-select-arrow" aria-hidden="true">⌄</span>
    </span>
  </label>;
}
