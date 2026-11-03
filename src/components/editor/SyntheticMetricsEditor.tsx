import type {Benchmark} from '../../models/project';
import {Field} from './Fields';

export function SyntheticMetricsEditor({benchmark, onChange}: {
  benchmark: Benchmark;
  onChange: (update: Partial<Benchmark>) => void
}) {
  const metrics = benchmark.syntheticMetrics;
  return <section>
    <div className="section-heading"><h2>Synthetic metrics <span>{metrics.length}/8</span></h2></div>
    <p className="hint">Each metric adds one bar per model. Enter legend names here and scores in each GPU card. All
      bars share a score scale.</p>
    {metrics.map((metric, index) => <div className="synthetic-metric" key={metric.id}>
      <Field label={`Legend ${index + 1}`}><input maxLength={80} value={metric.label} onChange={event => onChange({
        syntheticMetrics: metrics.map(item => item.id === metric.id ? {
          ...item,
          label: event.target.value
        } : item)
      })}/></Field>
      <div className="two-cols">
        <Field label={`Metric ${index + 1} color`}>
          <input type="color" value={metric.color}
                 onChange={event => onChange({
                   syntheticMetrics: metrics.map(item => item.id === metric.id ? {
                     ...item,
                     color: event.target.value
                   } : item)
                 })}/>
        </Field>
        <button type="button" disabled={metrics.length === 1}
                onClick={() => onChange({syntheticMetrics: metrics.filter(item => item.id !== metric.id)})}
                aria-label={`Remove metric ${index + 1}`}>Remove
        </button>
      </div>
    </div>)}
    <button type="button" className="add-gpu" disabled={metrics.length >= 8} onClick={() => onChange({
      syntheticMetrics: [...metrics, {
        id: crypto.randomUUID(),
        label: `Test ${metrics.length + 1}`,
        color: ['#fecd8c', '#b9c089', '#e60f77', '#89aef6'][metrics.length % 4]
      }]
    })}>+ Add metric
    </button>
  </section>;
}
