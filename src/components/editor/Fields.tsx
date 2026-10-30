import {useId, type ReactNode} from 'react';

export function Field({label, children, error}: {label: string; children: ReactNode; error?: string}) {
  return <label className={`field ${error ? 'invalid' : ''}`}><span>{label}</span>{children}{error && <small role="alert">{error}</small>}</label>;
}
export function NumericInput({value, onChange, label, disabled, error}: {value: number | null | undefined; onChange: (value: number | null) => void; label: string; disabled?: boolean; error?: string}) {
  const id = useId();
  return <Field label={label} error={error}><input aria-invalid={!!error} aria-describedby={error ? id : undefined} type="number" min="0" step="any" placeholder="N/A" disabled={disabled} value={value == null || !Number.isFinite(value) ? '' : value} onChange={event => onChange(event.target.value === '' ? null : event.target.valueAsNumber)}/>{error && <span className="sr-only" id={id}>{error}</span>}</Field>;
}
