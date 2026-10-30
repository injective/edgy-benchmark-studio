import type {ChartSettings as Settings} from '../../models/project';
import {presets} from '../../data/sample';
import {Field} from './Fields';

export function ChartSettings({settings, onChange}: {settings: Settings; onChange: (update: Partial<Settings>) => void}) {
  return <>
    <section><div className="section-heading"><h2>Composition</h2><span className="unit">01</span></div>
      <Field label="Quick preset"><select value="" onChange={event => { const {label: _label, ...preset} = presets[event.target.value as keyof typeof presets]; onChange(preset); }}><option value="" disabled>Choose a preset…</option>{Object.entries(presets).map(([key, preset]) => <option value={key} key={key}>{preset.label}</option>)}</select></Field>
      <Field label="Layout"><select value={settings.layout} onChange={event => onChange({layout: event.target.value as Settings['layout']})}><option value="auto">Automatic</option><option value="simple">Simple comparison</option><option value="detailed">Detailed comparison</option><option value="ranking">GPU ranking</option></select></Field>
      <Field label="Visible metrics"><div className="segmented"><button className={settings.metrics === 'average' ? 'selected' : ''} aria-pressed={settings.metrics === 'average'} onClick={() => onChange({metrics: 'average'})}>Average</button><button className={settings.metrics === 'both' ? 'selected' : ''} aria-pressed={settings.metrics === 'both'} onClick={() => onChange({metrics: 'both'})}>Avg + 1% Low</button></div></Field>
      <Field label="Sort order"><select value={settings.sort} onChange={event => onChange({sort: event.target.value as Settings['sort']})}><option value="manual">Manual order</option><option value="avgDescending">Average FPS · highest first</option><option value="avgAscending">Average FPS · lowest first</option></select></Field>
      <div className="two-cols"><Field label="Canvas"><select value={settings.aspectRatio} onChange={event => onChange({aspectRatio: event.target.value as Settings['aspectRatio']})}><option>16:9</option><option>9:16</option></select></Field><Field label="Output"><select value={settings.outputSize} onChange={event => onChange({outputSize: event.target.value as Settings['outputSize']})}><option value="1080">1080p</option><option value="1440">1440p</option><option value="2160">4K UHD</option></select></Field></div>
    </section>
    <section><div className="section-heading"><h2>Appearance</h2><span className="unit">02</span></div>
      <Field label="Theme"><select value={settings.themeId} onChange={event => {const themeId = event.target.value as Settings['themeId']; onChange({themeId, background: themeId === 'overlay' ? 'transparent' : 'solid'});}}><option value="dark">Dark Minimal</option><option value="overlay">Transparent Overlay</option></select></Field>
      <Field label="Background"><select value={settings.background} onChange={event => onChange({background: event.target.value as Settings['background']})}><option value="solid">Solid</option><option value="gradient">Subtle gradient</option><option value="transparent">Transparent</option></select></Field>
      <div className="two-cols"><Field label="Accent"><input type="color" value={settings.accent} onChange={event => onChange({accent: event.target.value})}/></Field><Field label="Background color"><input type="color" value={settings.backgroundColor} onChange={event => onChange({backgroundColor: event.target.value})}/></Field></div>
      <Field label="Display precision"><select value={settings.decimals} onChange={event => onChange({decimals: Number(event.target.value) as Settings['decimals']})}><option value="0">Whole numbers</option><option value="1">1 decimal place</option><option value="2">2 decimal places</option></select></Field>
    </section>
    <section><div className="section-heading"><h2>Motion</h2><span className="unit">03</span></div>
      <Field label="Entrance animation"><select value={settings.animation} onChange={event => onChange({animation: event.target.value as Settings['animation']})}><option value="none">None · static</option><option value="grow">Grow bars</option><option value="slide">Slide in</option><option value="fade">Fade in</option></select></Field>
      <div className="two-cols"><Field label={`Duration · ${settings.durationSeconds}s`}><input type="range" min="3" max="15" step="0.5" value={settings.durationSeconds} onChange={event => onChange({durationSeconds: Number(event.target.value)})}/></Field><Field label="Frame rate"><select value={settings.fps} onChange={event => onChange({fps: Number(event.target.value) as 30 | 60})}><option value="30">30 fps</option><option value="60">60 fps</option></select></Field></div>
    </section>
  </>;
}
