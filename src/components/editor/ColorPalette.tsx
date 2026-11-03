import {useState} from 'react';

const defaults = ['#fecd8c', '#b9c089', '#001317', '#fafafa', '#e60f77', '#f58c79', '#76cbbb', '#89aef6'];
const storageKey = 'gpu-benchmark-studio:colors';
function savedColors(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(value) ? value.filter((color): color is string => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)).slice(0, 16) : [];
  } catch {return [];}
}
export function ColorPalette({color, index, onChange}: {color: string; index: number; onChange: (color: string) => void}) {
  // Read shared saved colors on render so each GPU sees new colors after an edit.
  const [, refresh] = useState(0);
  const colors = [...new Set([...defaults, ...savedColors()])];
  const [message, setMessage] = useState('');
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...new Set([...savedColors(), color])].slice(-16)));
      refresh(value => value + 1); setMessage('Color saved');
    } catch {setMessage('Could not save palette on this device');}
  }
  return <div className="gpu-palette">
    <div className="gpu-swatches" role="group" aria-label={`Color presets for GPU ${index}`}>
      {colors.map(value => <button key={value} type="button" className="gpu-swatch" style={{backgroundColor: value}} aria-label={`Use ${value} for GPU ${index}`} title={value} aria-pressed={color.toLowerCase() === value.toLowerCase()} onClick={() => onChange(value)}/>)}
    </div>
    <button type="button" className="save-color" disabled={colors.includes(color.toLowerCase())} onClick={save}>+ Save current color</button>
    {message && <span className="palette-message" role="status">{message}</span>}
  </div>;
}
