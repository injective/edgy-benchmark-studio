import type {GPUResult, Project} from '../../models/project';
import {statusLabels} from '../../utils/chart';
import {Field, NumericInput} from './Fields';
import {ColorPalette} from './ColorPalette';

export function GPUResultsEditor({project, onChange, issues}: {project: Project; onChange: (results: GPUResult[]) => void; issues: {path: string; message: string}[]}) {
  const rows = project.benchmark.results;
  function patch(index: number, update: Partial<GPUResult>) { onChange(rows.map((row, i) => i === index ? {...row, ...update} : row)); }
  function move(index: number, direction: number) {
    const next = [...rows]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; onChange(next);
  }
  const error = (index: number, field: string) => issues.find(issue => issue.path === `benchmark.results.${index}.${field}`)?.message;
  return <section className="results-editor">
    <div className="section-heading"><h2>GPU results <span>{rows.length}/12</span></h2><span className="unit">{project.benchmark.testMode === 'synthetic' ? 'SCORE' : 'FPS'}</span></div>
    {rows.map((row, index) => <article className="gpu-card" key={row.id}>
      <div className="gpu-card-top"><span className="row-index">{String(index + 1).padStart(2, '0')}</span><input aria-label={`Color for GPU ${index + 1}`} className="color-dot" type="color" value={row.color ?? project.settings.accent} onInput={event => patch(index, {color: event.currentTarget.value})} onChange={event => patch(index, {color: event.target.value})}/><span className="vendor-label">{row.vendor ?? 'Other'}</span><div className="row-actions">
        <button title="Move up" aria-label={`Move GPU ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
        <button title="Move down" aria-label={`Move GPU ${index + 1} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>↓</button>
        <button title="Remove GPU" aria-label={`Remove GPU ${index + 1}`} disabled={rows.length === 1} onClick={() => onChange(rows.filter((_, i) => i !== index))}>×</button>
      </div></div>
      <ColorPalette color={row.color ?? project.settings.accent} index={index + 1} onChange={color => patch(index, {color})}/>
      <Field label="Graphics card" error={error(index, 'name')}><input value={row.name} maxLength={160} onChange={event => patch(index, {name: event.target.value})}/></Field>
      {project.benchmark.testMode === 'synthetic' ? <div className="synthetic-values">{project.benchmark.syntheticMetrics.map(metric => <NumericInput key={metric.id} label={metric.label || 'Unnamed metric'} value={row.syntheticValues?.[metric.id]} disabled={row.status !== 'ok'} onChange={value => patch(index, {syntheticValues: {...row.syntheticValues, [metric.id]: value}})}/>)}</div> : <div className="two-cols"><NumericInput label="Average FPS" value={row.avgFps} disabled={row.status !== 'ok'} error={error(index, 'avgFps')} onChange={avgFps => patch(index, {avgFps})}/><NumericInput label="1% Low FPS" value={row.low1Fps} disabled={row.status !== 'ok'} error={error(index, 'low1Fps')} onChange={low1Fps => patch(index, {low1Fps})}/></div>}
      <div className="two-cols"><Field label="Result status"><select value={row.status} onChange={event => patch(index, {status: event.target.value as GPUResult['status']})}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label="Vendor"><select value={row.vendor ?? 'Other'} onChange={event => patch(index, {vendor: event.target.value as GPUResult['vendor']})}>{['AMD', 'NVIDIA', 'Intel', 'Other'].map(value => <option key={value}>{value}</option>)}</select></Field></div>
      {error(index, 'id') && <p className="error">{error(index, 'id')}</p>}
    </article>)}
    <button className="add-gpu" disabled={rows.length >= 12} onClick={() => onChange([...rows, {id: crypto.randomUUID(), name: `GPU ${rows.length + 1}`, vendor: 'Other', status: 'ok', avgFps: null, low1Fps: null, color: project.settings.accent}])}>+ Add graphics card</button>
    {project.settings.sort !== 'manual' && <p className="hint">Arrow buttons change manual order. The preview sorts by {project.benchmark.testMode === 'synthetic' ? 'the first metric' : 'FPS' }.</p>}
  </section>;
}
