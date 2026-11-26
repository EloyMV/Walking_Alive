export default function ViewSwitcher({ value, options, onChange }) {
  return <div className="view-switcher" role="group" aria-label="Vista de rutas">
    {options.map(({ value: mode, label }) => <button key={mode} type="button" aria-pressed={value === mode} onClick={() => onChange(mode)}>{label}</button>)}
  </div>;
}
