import {Field} from './Fields';
import {useEffect, useRef, useState} from 'react';
import type {Project} from '../../models/project';
import {downloadBlob, exportPNG} from '../../utils/export';
import {totalDurationSeconds, outputDimensions} from '../../utils/chart';

export function ExportPanel({project, invalid, onBackgroundChange, onSettingsChange}: {project: Project; invalid: boolean; onSettingsChange: (settings: Partial<Project['settings']>) => void; onBackgroundChange: (background: Project['settings']['background']) => void}) {
  const transparent = project.settings.background === 'transparent';
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [job, setJob] = useState<{id: string; filename: string} | null>(null);
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alive = useRef(true);
  useEffect(() => {alive.current = true; return () => {alive.current = false; clearTimeout(timer.current);};}, []);
  async function png() {
    setBusy(true); setMessage('Preparing full-resolution PNG…');
    try { await exportPNG(project, transparent); setMessage('PNG downloaded. Ready to place above your footage.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'PNG export failed.'); }
    finally { setBusy(false); }
  }
  async function mov() {
    setBusy(true); setProgress(0); setJob(null); setMessage('Connecting to local renderer…');
    const renderProject = structuredClone(project);
    if (transparent) renderProject.settings.background = 'transparent';
    try {
      const response = await fetch('/api/renders', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(renderProject)});
      if (!response.ok) throw new Error(await response.text());
      const created: {id: string} = await response.json();
      setMessage(project.settings.videoFormat === 'mov' ? 'Rendering ProRes 4444…' : 'Rendering MP4…');
      async function poll() {
        if (!alive.current) return;
        try {
          const result = await fetch(`/api/renders/${created.id}`);
          if (!result.ok) throw new Error(await result.text());
          const status: {state: string; progress: number; error?: string; filename: string} = await result.json();
          if (!alive.current) return;
          setProgress(status.progress);
          if (status.state === 'failed') throw new Error(status.error || 'Render failed.');
          if (status.state === 'done') {setBusy(false); setJob({id: created.id, filename: status.filename}); setMessage(`Saved to exports/${status.filename}`);}
          else timer.current = setTimeout(poll, 1000);
        } catch (error) {if (alive.current) {setBusy(false); setMessage(`Renderer error: ${error instanceof Error ? error.message : 'Connection lost'}. PNG export is available.`);}}
      }
      await poll();
    } catch {
      setBusy(false); setMessage('Local renderer unavailable or busy. Run npm run renderer in a second terminal, then retry. You can also download a render job for the CLI.');
    }
  }
  const dimensions = outputDimensions(project.settings);
  return <section className="export-panel"><div className="section-heading"><h2>Export graphics</h2><span className="alpha-badge">ALPHA</span></div>
    <p className="hint">{dimensions.width} × {dimensions.height} · {project.settings.fps} fps · {totalDurationSeconds(project.settings)}s</p>
    <Field label="Video format"><select value={project.settings.videoFormat} disabled={busy} onChange={event => {const videoFormat = event.target.value as Project['settings']['videoFormat']; onSettingsChange({videoFormat, ...(videoFormat === 'mp4' && transparent ? {background: 'solid' as const} : {})});}}><option value="mov">MOV · ProRes 4444 · alpha</option><option value="mp4">MP4 · H.264 · GPU supported</option></select></Field>
    <Field label="Render device"><select value={project.settings.renderDevice} disabled={busy} onChange={event => onSettingsChange({renderDevice: event.target.value as Project['settings']['renderDevice']})}><option value="auto">Auto · prefer GPU</option><option value="gpu">GPU</option><option value="cpu">CPU</option></select></Field>
    <p className="hint">{project.settings.videoFormat === 'mov' ? 'MOV: GPU can assist frame graphics; ProRes encoding uses CPU on Windows.' : 'MP4: GPU encoding uses NVIDIA NVENC. Transparency is unavailable.'}</p>
    <label className="checkbox"><input type="checkbox" disabled={busy || project.settings.videoFormat === 'mp4'} checked={transparent} onChange={event => onBackgroundChange(event.target.checked ? 'transparent' : 'solid')}/> Transparent background</label>
    <button className="primary full" disabled={busy || invalid} onClick={png}>↓ Export PNG</button>
    <button className="secondary full" disabled={busy || invalid || (project.settings.videoFormat === 'mp4' && transparent)} onClick={mov}>Export {project.settings.videoFormat.toUpperCase()} <span>{project.settings.videoFormat === 'mov' ? 'ProRes 4444' : 'H.264'}</span></button>
    <button className="text-button full" disabled={invalid} onClick={() => {const copy = structuredClone(project); if (transparent) copy.settings.background = 'transparent'; downloadBlob(new Blob([JSON.stringify(copy, null, 2)], {type: 'application/json'}), 'render-job.json');}}>Download CLI render job ↗</button>
    {busy && <progress aria-label="Export progress" value={progress} max={1}/>}
    <p className="export-message" role="status">{invalid ? 'Resolve validation errors before exporting.' : message}</p>
    {job && <a className="download-link" href={`/api/renders/${job.id}/file`} download={job.filename}>Download rendered MOV ↓</a>}
  </section>;
}

