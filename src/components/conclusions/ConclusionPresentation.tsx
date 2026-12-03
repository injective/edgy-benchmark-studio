import { useEffect, useState } from 'react';
import { Player } from '@remotion/player';
import type { ConclusionGroup } from '../../models/conclusions';
import {
  conclusionDimensions,
  conclusionDurationFrames,
  defaultConclusionRenderOptions,
  type ConclusionRenderOptions,
} from '../../models/conclusion-render';
import { ConclusionComposition } from '../../../remotion/ConclusionComposition';
import { ConclusionChart } from '../chart/ConclusionChart';
import { Field } from '../editor/Fields';
import { exportConclusionPNG } from '../../utils/export-conclusions';

interface RenderJob {
  id: string;
  state: 'rendering' | 'done' | 'failed';
  progress: number;
  filename?: string;
  error?: string;
}

async function readResponse(response: Response) {
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'The renderer could not complete the request.');
  return result;
}

export function ConclusionPresentation({ group, page }: { group: ConclusionGroup; page: number }) {
  const [options, setOptions] = useState(defaultConclusionRenderOptions);
  const [allSlides, setAllSlides] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [job, setJob] = useState<RenderJob | null>(null);
  const [starting, setStarting] = useState(false);
  const [exportingPNG, setExportingPNG] = useState(false);
  const [message, setMessage] = useState('');
  const rendering = starting || job?.state === 'rendering';
  const inputProps = { group, options, page: allSlides ? null : page };
  const dimensions = conclusionDimensions(options);

  function updateOptions(update: Partial<ConclusionRenderOptions>) {
    setOptions((current) => ({ ...current, ...update }));
    setPlaying(false);
  }

  useEffect(() => setPlaying(false), [page, group]);

  // Polling only reads the job status; leaving this view does not cancel the render.
  useEffect(() => {
    if (!job || job.state !== 'rendering') return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetch(`/api/renders/${job.id}`, { signal: controller.signal })
        .then(readResponse)
        .then((result: RenderJob) => setJob(result))
        .catch((error) => {
          if (!controller.signal.aborted) {
            setJob((current) => (current ? { ...current, state: 'failed' } : null));
            setMessage(`Cannot read render progress: ${error.message}`);
          }
        });
    }, 1000);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [job]);

  async function renderVideo() {
    setStarting(true);
    setMessage('');
    setJob(null);
    try {
      const result = await fetch('/api/conclusion-renders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inputProps),
      }).then(readResponse);
      setJob({ id: result.id, state: 'rendering', progress: 0 });
    } catch (error) {
      setMessage(
        `${error instanceof Error ? error.message : error} Start all services with npm start.`,
      );
    } finally {
      setStarting(false);
    }
  }

  async function exportPNG() {
    setExportingPNG(true);
    setMessage('');
    try {
      await exportConclusionPNG(group, page, options);
      setMessage(`Slide ${page + 1} exported as a ${dimensions.width} × ${dimensions.height} PNG.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'PNG export failed.');
    } finally {
      setExportingPNG(false);
    }
  }

  return (
    <>
      <div className="conclusions-chart">
        {playing ? (
          <Player
            key={`${page}-${allSlides}-${JSON.stringify(options)}`}
            component={ConclusionComposition}
            inputProps={inputProps}
            compositionWidth={1920}
            compositionHeight={1080}
            fps={options.fps}
            durationInFrames={conclusionDurationFrames(inputProps)}
            controls
            autoPlay
            style={{ width: '100%' }}
          />
        ) : (
          <ConclusionChart group={group} page={page} />
        )}
      </div>
      <div className="conclusions-export-controls">
        <Field label="Video slides">
          <select
            value={allSlides ? 'all' : 'current'}
            onChange={(event) => {
              setAllSlides(event.target.value === 'all');
              setPlaying(false);
            }}
          >
            <option value="all">All slides, in order</option>
            <option value="current">Current slide</option>
          </select>
        </Field>
        <Field label="Video format">
          <select
            value={options.videoFormat}
            onChange={(event) =>
              updateOptions({ videoFormat: event.target.value as 'mp4' | 'mov' })
            }
          >
            <option value="mp4">MP4 (H.264)</option>
            <option value="mov">MOV (ProRes 4444)</option>
          </select>
        </Field>
        <Field label="Resolution">
          <select
            value={options.outputSize}
            onChange={(event) =>
              updateOptions({
                outputSize: event.target.value as ConclusionRenderOptions['outputSize'],
              })
            }
          >
            <option value="1080">1920 × 1080</option>
            <option value="1440">2560 × 1440</option>
            <option value="2160">3840 × 2160</option>
          </select>
        </Field>
        <Field label="Render with">
          <select
            value={options.renderDevice}
            onChange={(event) =>
              updateOptions({
                renderDevice: event.target.value as ConclusionRenderOptions['renderDevice'],
              })
            }
          >
            <option value="auto">Auto (prefer GPU)</option>
            <option value="gpu">GPU</option>
            <option value="cpu">CPU</option>
          </select>
        </Field>
        <Field label="Frame rate">
          <select
            value={options.fps}
            onChange={(event) => updateOptions({ fps: Number(event.target.value) as 30 | 60 })}
          >
            <option value="30">30 FPS</option>
            <option value="60">60 FPS</option>
          </select>
        </Field>
        <Field label="Seconds per slide">
          <input
            type="number"
            min="3"
            max="30"
            step="0.5"
            value={options.durationSeconds}
            onChange={(event) =>
              updateOptions({
                durationSeconds: Math.min(30, Math.max(3, Number(event.target.value))),
              })
            }
          />
        </Field>
        <Field label="Pause before animation (seconds)">
          <input
            type="number"
            min="0"
            max="10"
            step="0.5"
            value={options.startPauseSeconds}
            onChange={(event) =>
              updateOptions({
                startPauseSeconds: Math.min(10, Math.max(0, Number(event.target.value))),
              })
            }
          />
        </Field>
      </div>
      <div className="conclusions-slide-toolbar">
        <button onClick={() => setPlaying((current) => !current)}>
          {playing ? 'Show final slide' : 'Preview animation'}
        </button>
        <button disabled={exportingPNG} onClick={() => void exportPNG()}>
          Export slide PNG
        </button>
        <button className="primary" disabled={rendering} onClick={() => void renderVideo()}>
          {rendering ? `Rendering ${Math.round((job?.progress ?? 0) * 100)}%` : 'Render video'}
        </button>
        {job?.state === 'done' && (
          <a className="primary" href={`/api/renders/${job.id}/file`} download={job.filename}>
            Download video
          </a>
        )}
      </div>
      <p>
        Video: {(conclusionDurationFrames(inputProps) / options.fps).toFixed(1)} seconds total. The
        pause is added to each slide. PNG exports the current slide at its final state. Export
        settings apply to this view.
      </p>
      {(message || job?.error) && <p role="status">{message || job?.error}</p>}
    </>
  );
}
