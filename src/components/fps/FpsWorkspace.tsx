import { useEffect, useState, type PointerEvent } from 'react';
import type { AiJobDetails, AiStatus } from '../../models/ai-studio';
import {
  maxAnalysisSeconds,
  videoExtensions,
  type FpsReport,
  type FpsResult,
  type Region,
  type Video,
} from '../../models/fps';
import { aiStudioApi } from '../../state/ai-studio-api';
import './fps.css';

const isDone = (state: string) => ['completed', 'failed', 'cancelled'].includes(state);
const message = (error: unknown) => (error instanceof Error ? error.message : 'Request failed.');
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const date = (value: string) => new Date(value).toLocaleString('en-GB');
const boxStyle = (area: Region) => ({
  left: `${area.x * 100}%`,
  top: `${area.y * 100}%`,
  width: `${area.width * 100}%`,
  height: `${area.height * 100}%`,
});

/** A frame on which the user drags a rectangle around a number. */
function AreaPicker(props: {
  src: string;
  fps: Region | null;
  low: Region | null;
  onPick: (area: Region) => void;
}) {
  const [start, setStart] = useState<{ x: number; y: number }>();
  const [drawn, setDrawn] = useState<Region>();
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const limit = (value: number) => Math.min(Math.max(value, 0), 1);
    return {
      x: limit((event.clientX - box.left) / box.width),
      y: limit((event.clientY - box.top) / box.height),
    };
  };
  const between = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  });
  return (
    <div
      className="fps-frame"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setStart(point(event));
      }}
      onPointerMove={(event) => start && setDrawn(between(start, point(event)))}
      onPointerUp={(event) => {
        if (start) {
          const area = between(start, point(event));
          if (area.width > 0.004 && area.height > 0.004) props.onPick(area);
        }
        setStart(undefined);
        setDrawn(undefined);
      }}
    >
      <img src={props.src} alt="Frame of the video" draggable={false} />
      {props.fps && (
        <span className="fps-box" style={boxStyle(props.fps)}>
          FPS
        </span>
      )}
      {props.low && (
        <span className="fps-box low" style={boxStyle(props.low)}>
          1% low
        </span>
      )}
      {drawn && <span className="fps-box" style={boxStyle(drawn)} />}
    </div>
  );
}

function Chart({ report }: { report: FpsReport }) {
  const top = report.max * 1.1;
  const last = Math.max(report.samples.length - 1, 1);
  const points = report.samples
    .map((sample, i) =>
      sample.value === null ? null : `${(i / last) * 600},${120 - (sample.value / top) * 120}`,
    )
    .filter(Boolean)
    .join(' ');
  return (
    <svg
      className="fps-chart"
      viewBox="0 0 600 120"
      preserveAspectRatio="none"
      role="img"
      aria-label={`FPS over time, from ${report.min} to ${report.max}`}
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function FpsWorkspace({ active }: { active: boolean }) {
  const [status, setStatus] = useState<AiStatus>();
  const [videos, setVideos] = useState<Video[]>([]);
  const [videoId, setVideoId] = useState('');
  const [time, setTime] = useState(0);
  const [frameTime, setFrameTime] = useState(0);
  const [drawing, setDrawing] = useState<'fps' | 'low'>('fps');
  const [areas, setAreas] = useState<{ fps: Region | null; low: Region | null }>({
    fps: null,
    low: null,
  });
  const [range, setRange] = useState({ from: 0, to: 0 });
  const [results, setResults] = useState<FpsResult[]>([]);
  // Empty means "follow the newest result".
  const [picked, setPicked] = useState('');
  const [shown, setShown] = useState<{ job: AiJobDetails; report?: FpsReport }>();
  const [uploading, setUploading] = useState<number>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      let again = 5000;
      try {
        const next = await aiStudioApi.status();
        if (stopped) return;
        setStatus(next);
        if (next.enabled) {
          const [files, list] = await Promise.all([aiStudioApi.videos(), aiStudioApi.fpsResults()]);
          const current = picked || list[0]?.id;
          let details: typeof shown;
          if (current) {
            const job = await aiStudioApi.job(current);
            const file = job.artifacts.find((artifact) => artifact.name === 'fps.json');
            details = { job, report: file && (await aiStudioApi.fpsReport(file.id)) };
          }
          if (stopped) return;
          setVideos(files);
          setResults(list);
          setShown(details);
          if (list.some((item) => !isDone(item.state))) again = 1000;
        }
        setError('');
      } catch (failure) {
        if (stopped) return;
        setStatus(undefined);
        setError(message(failure));
      }
      timer = setTimeout(refresh, again);
    }
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [active, picked, version]);

  const video = videos.find((item) => item.id === videoId) ?? videos[0];

  // A new video starts with a clean range; the drawn areas stay, as overlays rarely move.
  useEffect(() => {
    if (!video) return;
    setRange({ from: 0, to: Math.min(Math.floor(video.duration), maxAnalysisSeconds) });
    setTime(0);
    setFrameTime(0);
  }, [video?.id]);

  // Wait for the slider to rest before asking for a frame.
  useEffect(() => {
    const timer = setTimeout(() => setFrameTime(time), 250);
    return () => clearTimeout(timer);
  }, [time]);

  async function act(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      setError('');
      setVersion((value) => value + 1);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  function upload(file: File) {
    setUploading(0);
    void act(async () => {
      try {
        const added = await aiStudioApi.addVideo(file, setUploading);
        setVideos((list) => [added, ...list]);
        setVideoId(added.id);
      } finally {
        setUploading(undefined);
      }
    });
  }

  if (!status?.enabled)
    return (
      <main className="fps">
        <section className="panel">
          <h2>FPS analysis is not running</h2>
          <p>
            {error ||
              (status ? 'This server runs without the local profile.' : 'Checking the API…')}
          </p>
          <p>
            Run <code>npm run start:local-ai</code>.
          </p>
        </section>
      </main>
    );

  const report = shown?.report;
  return (
    <main className="fps">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="panel">
        <h2>Video</h2>
        <p role="status">{status.workerOnline ? 'Worker online' : 'Worker offline'}</p>
        <label>
          Add a recording with an FPS overlay
          <input
            type="file"
            accept={videoExtensions.map((extension) => `.${extension}`).join(',')}
            disabled={uploading !== undefined}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload(file);
              event.target.value = '';
            }}
          />
        </label>
        {uploading !== undefined && <progress max={100} value={uploading} />}
        {video && (
          <>
            <label>
              Recording
              <select value={video.id} onChange={(event) => setVideoId(event.target.value)}>
                {videos.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {clock(item.duration)} · {item.width}×{item.height}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>Drag on the frame around the digits only</legend>
              {(
                [
                  ['fps', 'FPS number'],
                  ['low', '1% low number (if the overlay shows it)'],
                ] as const
              ).map(([field, label]) => (
                <label key={field}>
                  <input
                    type="radio"
                    name="fps-area"
                    checked={drawing === field}
                    onChange={() => setDrawing(field)}
                  />
                  {label}
                </label>
              ))}
              {areas.low && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setAreas({ ...areas, low: null })}
                >
                  Remove the 1% low area
                </button>
              )}
            </fieldset>
            <AreaPicker
              src={aiStudioApi.frameUrl(video.id, frameTime)}
              fps={areas.fps}
              low={areas.low}
              onPick={(area) => setAreas({ ...areas, [drawing]: area })}
            />
            <label>
              Frame at {clock(time)}
              <input
                type="range"
                min={0}
                max={Math.floor(video.duration)}
                value={time}
                onChange={(event) => setTime(Number(event.target.value))}
              />
            </label>
            <div className="fps-range">
              {(['from', 'to'] as const).map((edge) => (
                <label key={edge}>
                  Count {edge} (seconds)
                  <input
                    type="number"
                    min={0}
                    max={Math.ceil(video.duration)}
                    value={range[edge]}
                    onChange={(event) => setRange({ ...range, [edge]: Number(event.target.value) })}
                  />
                </label>
              ))}
            </div>
            <div className="fps-actions">
              <button
                disabled={busy || !areas.fps || range.to - range.from < 1}
                onClick={() =>
                  void act(async () => {
                    await aiStudioApi.analyseFps({
                      videoId: video.id,
                      fps: areas.fps!,
                      low: areas.low,
                      ...range,
                    });
                    setPicked('');
                  })
                }
              >
                Count FPS
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Delete the app's copy of ${video.name}?`))
                    void act(() => aiStudioApi.removeVideo(video.id));
                }}
              >
                Delete video
              </button>
            </div>
          </>
        )}
      </section>
      {shown && (
        <section className="panel" aria-label="FPS result">
          <h2>{results.find((item) => item.id === shown.job.id)?.payload.videoName}</h2>
          <p>
            {shown.job.state.replaceAll('_', ' ')} · {date(shown.job.createdAt)}
          </p>
          {shown.job.progress !== null && !isDone(shown.job.state) && (
            <progress max={100} value={shown.job.progress} />
          )}
          {shown.job.error && <p className="error">{shown.job.error}</p>}
          {report && (
            <>
              <dl className="fps-numbers">
                <div>
                  <dt>Average FPS</dt>
                  <dd>{report.average}</dd>
                </div>
                <div>
                  <dt>1% low (from overlay)</dt>
                  <dd>{report.onePercentLow ?? '—'}</dd>
                </div>
                <div>
                  <dt>Min – max shown</dt>
                  <dd>
                    {report.min} – {report.max}
                  </dd>
                </div>
              </dl>
              <Chart report={report} />
              <p>
                Read from the overlay in {report.read} of {report.total} sampled frames. This is the
                average of the numbers shown on screen, not of every game frame.
              </p>
              {report.warnings.map((warning) => (
                <p key={warning} className="error">
                  {warning}
                </p>
              ))}
            </>
          )}
          {!isDone(shown.job.state) && shown.job.state !== 'cancel_requested' && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void act(() => aiStudioApi.cancel(shown.job.id))}
            >
              Cancel
            </button>
          )}
          {(shown.job.state === 'failed' || shown.job.state === 'cancelled') && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await aiStudioApi.retry(shown.job.id);
                  setPicked('');
                })
              }
            >
              Retry
            </button>
          )}
        </section>
      )}
      {results.length > 1 && (
        <details className="panel">
          <summary>History ({results.length - 1})</summary>
          <ul>
            {results
              .filter((item) => item.id !== shown?.job.id)
              .map((item) => (
                <li key={item.id}>
                  <button type="button" className="secondary" onClick={() => setPicked(item.id)}>
                    <span>
                      {item.payload.videoName}
                      {item.state === 'completed' ? '' : ` (${item.state.replaceAll('_', ' ')})`}
                    </span>
                    <time dateTime={item.createdAt}>{date(item.createdAt)}</time>
                  </button>
                </li>
              ))}
          </ul>
        </details>
      )}
    </main>
  );
}
