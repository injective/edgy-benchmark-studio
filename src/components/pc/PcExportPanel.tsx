import { useEffect, useState } from 'react';
import { Player } from '@remotion/player';
import { PcConfigComposition } from '../../../remotion/PcConfigComposition';
import type { PcConfig } from '../../models/pc-config';
import { pcDurationFrames } from '../../models/pc-render';
import {
  conclusionDimensions,
  defaultConclusionRenderOptions,
  type ConclusionRenderOptions,
} from '../../models/conclusion-render';
import { PcConfigSlide } from './PcConfigSlide';
import { exportSlidePNG } from '../../utils/export-slide';
import { Field } from '../editor/Fields';

interface Job {
  id: string;
  state: 'rendering' | 'done' | 'failed';
  progress: number;
  filename?: string;
  error?: string;
}
async function responseData(response: Response) {
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(data?.error ?? 'Could not reach the renderer. Start services with npm start.');
  return data;
}
export function PcExportPanel({ document, invalid }: { document: PcConfig; invalid: boolean }) {
  const [options, setOptions] = useState(defaultConclusionRenderOptions);
  const [playing, setPlaying] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const props = { document, options };
  useEffect(() => setPlaying(false), [document, options]);
  useEffect(() => {
    if (job?.state !== 'rendering') return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void fetch(`/api/renders/${job.id}`, { signal: controller.signal })
        .then(responseData)
        .then(setJob)
        .catch((error) => {
          if (!controller.signal.aborted) {
            setJob((current) =>
              current ? { ...current, state: 'failed', error: error.message } : null,
            );
          }
        });
    }, 1000);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [job]);
  function update(update: Partial<ConclusionRenderOptions>) {
    setOptions((current) => ({ ...current, ...update }));
  }
  async function exportPNG() {
    setBusy(true);
    setMessage('');
    try {
      const { width, height } = conclusionDimensions(options);
      await exportSlidePNG(PcConfigSlide, { document }, width, height, document.name);
      setMessage(`PNG exported: ${width} × ${height}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'PNG export failed.');
    } finally {
      setBusy(false);
    }
  }
  async function renderVideo() {
    setBusy(true);
    setMessage('');
    setJob(null);
    try {
      const { id } = await fetch('/api/pc-renders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(props),
      }).then(responseData);
      setJob({ id, state: 'rendering', progress: 0 });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Video export failed.');
    } finally {
      setBusy(false);
    }
  }
  const rendering = job?.state === 'rendering';
  return (
    <section className="pc-preview-panel">
      <div className="pc-preview-heading">
        <h2>PC configuration preview</h2>
        <span>16:9 · {options.outputSize}p</span>
      </div>
      <div className="pc-slide-preview">
        {playing ? (
          <Player
            component={PcConfigComposition}
            inputProps={props}
            compositionWidth={1920}
            compositionHeight={1080}
            fps={options.fps}
            durationInFrames={pcDurationFrames(props)}
            controls
            autoPlay
            style={{ width: '100%' }}
          />
        ) : (
          <PcConfigSlide document={document} />
        )}
      </div>
      <div className="pc-export-options">
        <Field label="PC output resolution">
          <select
            value={options.outputSize}
            onChange={(event) =>
              update({ outputSize: event.target.value as ConclusionRenderOptions['outputSize'] })
            }
          >
            <option value="1080">1920 × 1080</option>
            <option value="1440">2560 × 1440</option>
            <option value="2160">3840 × 2160</option>
          </select>
        </Field>
        <Field label="PC video format">
          <select
            value={options.videoFormat}
            onChange={(event) => update({ videoFormat: event.target.value as 'mp4' | 'mov' })}
          >
            <option value="mp4">MP4 · H.264</option>
            <option value="mov">MOV · ProRes 4444</option>
          </select>
        </Field>
        <Field label="PC render device">
          <select
            value={options.renderDevice}
            onChange={(event) =>
              update({
                renderDevice: event.target.value as ConclusionRenderOptions['renderDevice'],
              })
            }
          >
            <option value="auto">Auto · prefer GPU</option>
            <option value="gpu">GPU</option>
            <option value="cpu">CPU</option>
          </select>
        </Field>
        <Field label="PC frame rate">
          <select
            value={options.fps}
            onChange={(event) => update({ fps: Number(event.target.value) as 30 | 60 })}
          >
            <option value="30">30 FPS</option>
            <option value="60">60 FPS</option>
          </select>
        </Field>
        <Field label="PC duration (seconds)">
          <input
            type="number"
            min="3"
            max="30"
            step=".5"
            value={options.durationSeconds}
            onChange={(event) =>
              update({ durationSeconds: Math.min(30, Math.max(3, Number(event.target.value))) })
            }
          />
        </Field>
        <Field label="PC initial pause (seconds)">
          <input
            type="number"
            min="0"
            max="10"
            step=".5"
            value={options.startPauseSeconds}
            onChange={(event) =>
              update({ startPauseSeconds: Math.min(10, Math.max(0, Number(event.target.value))) })
            }
          />
        </Field>
      </div>
      <div className="pc-actions">
        <button disabled={invalid} onClick={() => setPlaying((value) => !value)}>
          {playing ? 'Show final PC slide' : 'Preview PC animation'}
        </button>
        <button disabled={invalid || busy} onClick={() => void exportPNG()}>
          Export PC PNG
        </button>
        <button
          className="primary"
          disabled={invalid || busy || rendering}
          onClick={() => void renderVideo()}
        >
          {rendering ? `Rendering ${Math.round((job.progress ?? 0) * 100)}%` : 'Render PC video'}
        </button>
        {job?.state === 'done' && (
          <a className="primary" href={`/api/renders/${job.id}/file`} download={job.filename}>
            Download PC video
          </a>
        )}
      </div>
      <p>
        {pcDurationFrames(props) / options.fps}s total, including the initial pause. PNG captures
        the finished slide. Video uses the same fonts, colors and layout.
      </p>
      <p role="status">{message || job?.error}</p>
    </section>
  );
}
