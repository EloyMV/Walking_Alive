import { useRef } from 'react';
import { useAccessibility } from '../context/AccessibilityContext';
import Select from './Select';

export default function AccessibilityPanel() {
  const dialog = useRef(null);
  const { settings, updateSettings, reset } = useAccessibility();
  return <>
    <button className="accessibility-trigger" type="button" aria-label="Abrir ajustes de accesibilidad" title="Accesibilidad" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="6.5" r="1" fill="currentColor" stroke="none" />
        <path d="m7 9 5 1 5-1M12 10v4m0 0-3 4m3-4 3 4" />
      </svg>
    </button>
    <dialog ref={dialog} className="accessibility-panel" aria-labelledby="accessibility-title">
      <div className="accessibility-heading"><h2 id="accessibility-title">A tu manera</h2><button type="button" className="button button-ghost button-small" aria-label="Cerrar ajustes de accesibilidad" onClick={() => dialog.current.close()}>Cerrar ×</button></div>
      <p className="muted">Personaliza la lectura y los colores. Tus ajustes se guardan en este navegador.</p>
      <Select label="Apariencia" value={settings.theme} onChange={(theme) => updateSettings({ theme })} options={[{ value: 'light', label: 'Modo claro' }, { value: 'dark', label: 'Modo oscuro' }, { value: 'system', label: 'Según el dispositivo' }]} />
      <fieldset className="font-controls"><legend>Tamaño de letra</legend><div>
        <button type="button" aria-label="Disminuir tamaño de letra" disabled={settings.fontScale <= .9} onClick={() => updateSettings({ fontScale: Math.max(.9, Math.round((settings.fontScale - .1) * 100) / 100) })}>A−</button>
        <output aria-live="polite">{Math.round(settings.fontScale * 100)} %</output>
        <button type="button" aria-label="Aumentar tamaño de letra" disabled={settings.fontScale >= 1.5} onClick={() => updateSettings({ fontScale: Math.min(1.5, Math.round((settings.fontScale + .1) * 100) / 100) })}>A+</button>
      </div></fieldset>
      <Select label="Colores y daltonismo" value={settings.vision} onChange={(vision) => updateSettings({ vision })} options={[{ value: 'standard', label: 'Colores originales' }, { value: 'protanopia', label: 'Protanopia · azul y amarillo' }, { value: 'deuteranopia', label: 'Deuteranopia · azul y ámbar' }, { value: 'tritanopia', label: 'Tritanopia · violeta y rosa' }, { value: 'contrast', label: 'Alto contraste' }]} />
      <p className="accessibility-note">Los estados conservan sus nombres y señales visuales para distinguirlos sin depender solo del color.</p>
      <button className="button button-ghost" type="button" onClick={reset}>Restablecer ajustes</button>
    </dialog>
  </>;
}
