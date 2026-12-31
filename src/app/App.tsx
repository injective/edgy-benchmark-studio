import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import { BenchmarkComposition } from '../../remotion/BenchmarkComposition';
import { BenchmarkChart } from '../components/chart/BenchmarkChart';
import { ChartSettingsDialog } from '../components/editor/ChartSettingsDialog';
import { SyntheticMetricsEditor } from '../components/editor/SyntheticMetricsEditor';
import { GPUResultsEditor } from '../components/editor/GPUResultsEditor';
import { ExportPanel } from '../components/editor/ExportPanel';
import { Field } from '../components/editor/Fields';
import { TestLibrary } from '../components/editor/TestLibrary';
import { ConclusionsWorkspace } from '../components/conclusions/ConclusionsWorkspace';
import { PcConfigurationWorkspace } from '../components/pc/PcConfigurationWorkspace';
import { AiStudioWorkspace } from '../components/ai-studio/AiStudioWorkspace';
import { TranscriptsWorkspace } from '../components/transcripts/TranscriptsWorkspace';
import { FpsWorkspace } from '../components/fps/FpsWorkspace';
import { parseProject, validationIssues, warnings, type Project } from '../models/project';
import { freshSample } from '../data/sample';
import { loadProject, saveProject } from '../state/persistence';
import {
  compositionFrames,
  totalDurationSeconds,
  outputDimensions,
  resolvedLayout,
} from '../utils/chart';
import { exportJSON } from '../utils/export';

type Workspace = 'editor' | 'conclusions' | 'pc' | 'ai' | 'transcripts' | 'fps';
const workspacePaths: Record<Workspace, string> = {
  editor: '/',
  conclusions: '/conclusions',
  pc: '/pc-config',
  ai: '/ai-studio',
  transcripts: '/transcripts',
  fps: '/fps',
};
const workspaceTitles: Record<Workspace, [string, string]> = {
  editor: ['Benchmark editor', '01'],
  conclusions: ['Performance summary', '02'],
  pc: ['PC configuration', '03'],
  ai: ['AI 3D Studio', '04'],
  transcripts: ['Video transcripts', '05'],
  fps: ['FPS from video', '06'],
};
function workspaceFromPath(): Workspace {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const match = Object.entries(workspacePaths).find(([, value]) => value === path);
  return (match?.[0] as Workspace) ?? 'editor';
}

export function App() {
  const [initial] = useState(loadProject);
  const [project, setProject] = useState<Project>(initial.project);
  const [message, setMessage] = useState(initial.message ?? '');
  const [saved, setSaved] = useState(false);
  const [allowSave, setAllowSave] = useState(!initial.message);
  const [playing, setPlaying] = useState(false);
  const [tab, setTab] = useState('data');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workspace, setWorkspace] = useState<Workspace>(workspaceFromPath);
  const [conclusionsVisited, setConclusionsVisited] = useState(
    () => workspaceFromPath() === 'conclusions',
  );
  const [pcVisited, setPcVisited] = useState(() => workspaceFromPath() === 'pc');
  const [aiVisited, setAiVisited] = useState(() => workspaceFromPath() === 'ai');
  const [transcriptsVisited, setTranscriptsVisited] = useState(
    () => workspaceFromPath() === 'transcripts',
  );
  const [fpsVisited, setFpsVisited] = useState(() => workspaceFromPath() === 'fps');
  const upload = useRef<HTMLInputElement>(null);
  const player = useRef<PlayerRef>(null);
  const issues = validationIssues(project);
  const notices = warnings(project);
  const settings = project.settings;
  const dimensions = outputDimensions(settings);
  const frames = compositionFrames(settings);
  function showWorkspace(next: Workspace) {
    setSettingsOpen(false);
    player.current?.pause();
    setPlaying(false);
    if (next === 'conclusions') setConclusionsVisited(true);
    if (next === 'pc') setPcVisited(true);
    if (next === 'ai') setAiVisited(true);
    if (next === 'transcripts') setTranscriptsVisited(true);
    if (next === 'fps') setFpsVisited(true);
    setWorkspace(next);
  }
  function navigate(next: Workspace) {
    const path = workspacePaths[next];
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    showWorkspace(next);
  }
  useEffect(() => {
    const onPopState = () => showWorkspace(workspaceFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  useEffect(() => {
    setSaved(false);
    if (!allowSave || validationIssues(project).length) return;
    const timeout = setTimeout(() => {
      try {
        saveProject(project);
        setSaved(true);
      } catch {
        setMessage('Autosave is unavailable. Export project JSON to keep your work.');
      }
    }, 350);
    return () => clearTimeout(timeout);
  }, [project, allowSave]);
  // Every edit returns to the finished, current chart; playback is explicitly restarted.
  useEffect(() => {
    player.current?.pause();
    player.current?.seekTo(frames - 1);
    setPlaying(false);
  }, [frames, project]);
  useEffect(() => {
    const current = player.current;
    const onEnd = () => setPlaying(false);
    current?.addEventListener('ended', onEnd);
    return () => current?.removeEventListener('ended', onEnd);
  }, []);
  function patchBenchmark(update: Partial<Project['benchmark']>) {
    setProject((current) => ({ ...current, benchmark: { ...current.benchmark, ...update } }));
  }
  function patchSettings(update: Partial<Project['settings']>) {
    setProject((current) => ({ ...current, settings: { ...current.settings, ...update } }));
  }
  async function importProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('Project files must be smaller than 2 MB.');
      const next = parseProject(JSON.parse(await file.text()));
      setProject(next);
      setAllowSave(true);
      setMessage('Project imported successfully.');
    } catch (error) {
      setMessage(
        `Import failed: ${error instanceof Error ? error.message : 'Invalid project file'}`,
      );
    }
    event.target.value = '';
  }
  function togglePlay() {
    if (!player.current) return;
    if (playing) {
      player.current.pause();
      setPlaying(false);
    } else {
      player.current.seekTo(0);
      player.current.play();
      setPlaying(true);
    }
  }
  const fieldError = (name: string) =>
    issues.find((issue) => issue.path === `benchmark.${name}`)?.message;
  return (
    <div className="studio">
      <header className="app-header">
        <a className="brand" href="./">
          <span className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          <span>
            GPU<span className="brand-light"> / BENCHMARK STUDIO</span>
          </span>
        </a>
        <span className="project-label">
          LOCAL WORKSPACE <span className="version">v0.1</span>
        </span>
        <div className="header-actions" hidden={workspace !== 'editor'}>
          <span className={`save-indicator ${saved ? 'saved' : ''}`} role="status">
            ●{' '}
            {saved
              ? 'All changes saved'
              : issues.length
                ? 'Unsaved · invalid data'
                : allowSave
                  ? 'Saving…'
                  : 'Autosave paused'}
          </span>
          <button
            className="secondary"
            disabled={issues.length > 0}
            onClick={() => exportJSON(project)}
          >
            Export project ↗
          </button>
          <button className="secondary" onClick={() => upload.current?.click()}>
            Import JSON
          </button>
          <input
            ref={upload}
            hidden
            type="file"
            accept=".json,application/json"
            onChange={importProject}
          />
        </div>
      </header>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">CREATE. COMPARE. EXPORT.</p>
          <h1>
            {workspaceTitles[workspace][0]}
            <span> / {workspaceTitles[workspace][1]}</span>
          </h1>
        </div>
        <p>Precise data. Consistent graphics.</p>
      </div>
      {message && (
        <div className="notice" role="status">
          <span>{message}</span>
          {!allowSave && (
            <button
              onClick={() => {
                setAllowSave(true);
                setMessage('');
              }}
            >
              Save current project
            </button>
          )}
          <button aria-label="Dismiss message" onClick={() => setMessage('')}>
            ×
          </button>
        </div>
      )}
      <nav className="workspace-navigation" aria-label="Workspace">
        <button aria-pressed={workspace === 'editor'} onClick={() => navigate('editor')}>
          Benchmark editor
        </button>
        <button
          aria-pressed={workspace === 'conclusions'}
          onClick={() => {
            navigate('conclusions');
          }}
        >
          Conclusions & slides
        </button>
        <button aria-pressed={workspace === 'pc'} onClick={() => navigate('pc')}>
          PC configuration
        </button>
        <button aria-pressed={workspace === 'ai'} onClick={() => navigate('ai')}>
          AI 3D Studio
        </button>
        <button aria-pressed={workspace === 'transcripts'} onClick={() => navigate('transcripts')}>
          Transcripts
        </button>
        <button aria-pressed={workspace === 'fps'} onClick={() => navigate('fps')}>
          FPS from video
        </button>
      </nav>
      <div hidden={workspace !== 'editor'}>
        <nav className="mobile-tabs" aria-label="Editor panels">
          {['data', 'preview', 'settings'].map((value) => (
            <button
              className={tab === value ? 'selected' : ''}
              key={value}
              onClick={() => setTab(value)}
            >
              {value === 'settings' ? 'Export' : value}
            </button>
          ))}
        </nav>
        <main className="workspace" data-mobile-tab={tab}>
          <aside className="data-panel panel">
            <div className="panel-heading">
              <h2>Benchmark data</h2>
              <span className="panel-icon">≡</span>
            </div>
            <div className="panel-body">
              <TestLibrary
                project={project}
                invalid={issues.length > 0}
                onOpen={(next) => {
                  setProject(next);
                  setAllowSave(true);
                  setMessage('Saved test and chart settings restored from the cloud library.');
                }}
              />
              <section>
                <div className="section-heading">
                  <h2>Game & test setup</h2>
                </div>
                <Field label="Benchmark mode">
                  <select
                    value={project.benchmark.testMode}
                    onChange={(event) => {
                      const testMode = event.target.value as Project['benchmark']['testMode'];
                      const previousDefault =
                        testMode === 'synthetic'
                          ? 'FRAMES PER SECOND · HIGHER IS BETTER'
                          : 'SCORE · HIGHER IS BETTER';
                      patchBenchmark({
                        testMode,
                        ...(project.benchmark.metricHeading === previousDefault
                          ? {
                              metricHeading:
                                testMode === 'synthetic'
                                  ? 'SCORE · HIGHER IS BETTER'
                                  : 'FRAMES PER SECOND · HIGHER IS BETTER',
                            }
                          : {}),
                      });
                    }}
                  >
                    <option value="games">Games · FPS</option>
                    <option value="synthetic">Synthetic tests · custom metrics</option>
                  </select>
                </Field>
                <Field label="Game / benchmark" error={fieldError('game')}>
                  <input
                    value={project.benchmark.game}
                    maxLength={160}
                    onChange={(event) => patchBenchmark({ game: event.target.value })}
                  />
                </Field>
                <Field label="Resolution" error={fieldError('resolution')}>
                  <input
                    value={project.benchmark.resolution}
                    maxLength={80}
                    onChange={(event) => patchBenchmark({ resolution: event.target.value })}
                  />
                </Field>
                <Field label="Graphics settings" error={fieldError('settings')}>
                  <textarea
                    value={project.benchmark.settings}
                    maxLength={200}
                    rows={2}
                    onChange={(event) => patchBenchmark({ settings: event.target.value })}
                  />
                </Field>
                <Field label="Metric heading">
                  <input
                    value={project.benchmark.metricHeading}
                    maxLength={160}
                    onChange={(event) => patchBenchmark({ metricHeading: event.target.value })}
                  />
                </Field>
                <Field label="Notes / source">
                  <textarea
                    value={project.benchmark.notes ?? ''}
                    maxLength={500}
                    rows={2}
                    onChange={(event) => patchBenchmark({ notes: event.target.value })}
                  />
                </Field>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={project.benchmark.illustrative}
                    onChange={(event) => patchBenchmark({ illustrative: event.target.checked })}
                  />{' '}
                  Illustrative sample data
                </label>
              </section>
              {project.benchmark.testMode === 'synthetic' && (
                <SyntheticMetricsEditor benchmark={project.benchmark} onChange={patchBenchmark} />
              )}
              <GPUResultsEditor
                project={project}
                issues={issues}
                onChange={(results) => patchBenchmark({ results })}
              />
              <button
                className="text-button full"
                onClick={() => {
                  if (
                    window.confirm(
                      'Replace the current project with illustrative sample data? Export JSON first if you need a backup.',
                    )
                  ) {
                    setProject(freshSample());
                    setAllowSave(true);
                    setMessage('Sample loaded. All FPS values are illustrative.');
                  }
                }}
              >
                ↺ Reset to sample
              </button>
            </div>
          </aside>
          <section className="preview-panel">
            <div className="preview-toolbar">
              <div>
                <span className="live-dot" /> LIVE PREVIEW
              </div>
              <span>
                {resolvedLayout(project).toUpperCase()} <span className="toolbar-divider">/</span>{' '}
                {dimensions.width} × {dimensions.height}
              </span>
            </div>
            <div className={`preview-stage ${settings.aspectRatio === '9:16' ? 'portrait' : ''}`}>
              <div className="canvas-corner top-left" />
              <div className="canvas-corner bottom-right" />
              <div
                className="chart-frame checkerboard"
                style={{ aspectRatio: settings.aspectRatio.replace(':', '/') }}
              >
                {!playing && <BenchmarkChart project={project} style={{ display: 'block' }} />}
                <div style={{ display: playing ? 'block' : 'none', width: '100%', height: '100%' }}>
                  <Player
                    ref={player}
                    component={BenchmarkComposition}
                    inputProps={{ project }}
                    durationInFrames={frames}
                    compositionWidth={dimensions.width}
                    compositionHeight={dimensions.height}
                    fps={settings.fps}
                    initialFrame={frames - 1}
                    style={{ width: '100%', height: '100%' }}
                    controls={false}
                    clickToPlay={false}
                  />
                </div>
              </div>
            </div>
            <div className="playback-bar">
              <button
                className="play-button"
                aria-label={playing ? 'Pause preview' : 'Restart animation preview'}
                onClick={togglePlay}
              >
                {playing ? 'Ⅱ' : '▶'}
              </button>
              <div className="playback-info">
                <strong>{playing ? 'Playing composition' : 'Preview animation'}</strong>
                <span>
                  {settings.animation === 'none'
                    ? 'Static composition'
                    : `${settings.animation} entrance`}{' '}
                  · {totalDurationSeconds(settings).toFixed(1)}s
                </span>
              </div>
              <div className="timeline">
                <i
                  className={playing ? 'playing' : ''}
                  style={{ animationDuration: `${totalDurationSeconds(settings)}s` }}
                />
              </div>
              <span className="fps-badge">{settings.fps} FPS</span>
            </div>
            <div className="preview-footnote">
              <span>↗ Shared renderer · accurate zero-based scale</span>
              <span>FIT TO VIEW</span>
            </div>
            {project.benchmark.illustrative && (
              <div className="sample-notice">
                <span>i</span>
                <div>
                  <strong>Illustrative sample</strong>
                  <p>
                    These values demonstrate the layout. Replace them with your own measurements
                    before publishing.
                  </p>
                </div>
              </div>
            )}
            {(issues.length > 0 || notices.length > 0) && (
              <div className="validation-panel" aria-live="polite">
                {issues.map((issue, i) => (
                  <p className="error" key={i}>
                    {issue.path}: {issue.message}
                  </p>
                ))}
                {notices.map((notice) => (
                  <p key={notice}>{notice}</p>
                ))}
              </div>
            )}
            <div className="workflow-note">
              <span>YOUR NEXT FRAME, READY.</span>
              <p>Export with alpha. Drop above gameplay in DaVinci Resolve.</p>
            </div>
          </section>
          <aside className="settings-panel panel export-only" aria-label="Graphics export">
            <div className="panel-heading">
              <h2>Export</h2>
              <button
                className="chart-settings-trigger"
                onClick={() => setSettingsOpen(true)}
                aria-haspopup="dialog"
              >
                ⚙ Chart settings
              </button>
            </div>
            <div className="panel-body">
              <ExportPanel
                onSettingsChange={patchSettings}
                project={project}
                invalid={issues.length > 0}
                onBackgroundChange={(background) => patchSettings({ background })}
              />
            </div>
          </aside>
        </main>
        {settingsOpen && (
          <ChartSettingsDialog
            project={project}
            onChange={patchSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </div>
      {conclusionsVisited && (
        <div hidden={workspace !== 'conclusions'}>
          <ConclusionsWorkspace />
        </div>
      )}
      {pcVisited && (
        <div hidden={workspace !== 'pc'}>
          <PcConfigurationWorkspace />
        </div>
      )}
      {aiVisited && (
        <div hidden={workspace !== 'ai'}>
          <AiStudioWorkspace active={workspace === 'ai'} />
        </div>
      )}
      {transcriptsVisited && (
        <div hidden={workspace !== 'transcripts'}>
          <TranscriptsWorkspace active={workspace === 'transcripts'} />
        </div>
      )}
      {fpsVisited && (
        <div hidden={workspace !== 'fps'}>
          <FpsWorkspace active={workspace === 'fps'} />
        </div>
      )}
      <footer className="app-footer">
        <span>
          <span className="live-dot" /> LOCAL AUTOSAVE · OPTIONAL CLOUD LIBRARY
        </span>
        <span>
          GPU BENCHMARK STUDIO <span className="toolbar-divider">/</span> BUILT FOR THE NEXT
          COMPARISON
        </span>
      </footer>
    </div>
  );
}
