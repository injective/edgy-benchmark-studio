import { useEffect, useState, type FormEvent } from 'react';
import type { AiJobDetails, AiProject, AiStatus } from '../../models/ai-studio';
import { ReferencePhotos } from './ReferencePhotos';
import { ProposalCard } from './ProposalCard';
import { isFinished } from '../../models/ai-studio';
import { gpuSpecSchema, illustrativeGpu, xfxDualFanGpu } from '../../models/scene-spec';
import { aiStudioApi } from '../../state/ai-studio-api';
import './ai-studio.css';

const empty = { title: '', vendor: '', model: '', brief: '' };
const kinds = {
  demo: 'Queue check',
  analyze: 'Photo analysis',
  gpu_preview: 'Preview',
  gpu_render: 'Video',
  transcribe: 'Transcript',
  fps: 'FPS analysis',
};
const message = (error: unknown) => (error instanceof Error ? error.message : 'Request failed.');

function readSpec(text: string) {
  try {
    const result = gpuSpecSchema.safeParse(JSON.parse(text));
    if (result.success) return { data: result.data };
    const issue = result.error.issues[0];
    return { error: `${issue.path.join('.') || 'spec'}: ${issue.message}` };
  } catch {
    return { error: 'This is not valid JSON.' };
  }
}

export function AiStudioWorkspace({ active }: { active: boolean }) {
  const [status, setStatus] = useState<AiStatus>();
  const [projects, setProjects] = useState<AiProject[]>([]);
  const [selected, setSelected] = useState('');
  const [jobs, setJobs] = useState<AiJobDetails[]>([]);
  const [draft, setDraft] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [specText, setSpecText] = useState(() => JSON.stringify(illustrativeGpu, null, 2));
  const spec = readSpec(specText);
  // Empty means "follow the newest job".
  const [picked, setPicked] = useState('');
  const shown = jobs.find((job) => job.id === picked) ?? jobs[0];
  const title = projects.find((project) => project.id === selected)?.title ?? '';
  const jobName = (job: AiJobDetails) =>
    `${kinds[job.kind]} · ${job.payload?.brand?.text ?? title}${
      job.state === 'completed' ? '' : ` (${job.state.replaceAll('_', ' ')})`
    }`;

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
          const list = await aiStudioApi.projects();
          const current = selected || list[0]?.id || '';
          const rows = current ? await aiStudioApi.jobs(current) : [];
          const details = await Promise.all(rows.map((job) => aiStudioApi.job(job.id)));
          if (stopped) return;
          setProjects(list);
          setSelected(current);
          setJobs(details);
          if (details.some((job) => !isFinished(job.state))) again = 1000;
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
  }, [active, selected, version]);

  async function act(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      setPicked('');
      setError('');
      setVersion((value) => value + 1);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  function create(event: FormEvent) {
    event.preventDefault();
    void act(async () => {
      const project = await aiStudioApi.createProject(draft);
      setDraft(empty);
      setJobs([]);
      setSelected(project.id);
    });
  }

  if (!status?.enabled)
    return (
      <main className="ai-studio">
        <section className="panel ai-setup">
          <h2>AI Studio is not running</h2>
          <p>
            {error ||
              (status ? 'This server runs without the local AI profile.' : 'Checking the API…')}
          </p>
          <p>
            Run <code>npm run ai:setup</code> once, then <code>npm run start:local-ai</code>. Other
            workspaces work without it.
          </p>
        </section>
      </main>
    );

  return (
    <main className="ai-studio">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="ai-columns">
        <aside className="panel">
          <h2>Projects</h2>
          <form onSubmit={create}>
            {(['title', 'vendor', 'model'] as const).map((field) => (
              <label key={field}>
                {field === 'title' ? 'Project title' : field === 'vendor' ? 'Vendor' : 'Model'}
                <input
                  value={draft[field]}
                  required={field === 'title'}
                  maxLength={field === 'vendor' ? 80 : 120}
                  onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
                />
              </label>
            ))}
            <label>
              What to create
              <textarea
                value={draft.brief}
                rows={3}
                maxLength={2000}
                onChange={(event) => setDraft({ ...draft, brief: event.target.value })}
              />
            </label>
            <button disabled={busy}>Create project</button>
          </form>
          <ul>
            {projects.map((project) => (
              <li key={project.id}>
                <button
                  className="secondary"
                  aria-pressed={project.id === selected}
                  onClick={() => {
                    setJobs([]);
                    setSelected(project.id);
                  }}
                >
                  {project.title}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className="panel">
          <h2>Jobs</h2>
          <p role="status">
            {status.workerOnline
              ? 'Worker online'
              : 'Worker offline. Jobs stay queued until it starts.'}
          </p>
          {selected && (
            <ReferencePhotos
              key={selected}
              projectId={selected}
              disabled={busy || !spec.data}
              onAnalyze={() => void act(() => aiStudioApi.analyze(selected, spec.data!))}
            />
          )}
          <div className="ai-presets">
            {(
              [
                ['Triple-fan template', illustrativeGpu],
                ['XFX dual-fan template', xfxDualFanGpu],
              ] as const
            ).map(([name, preset]) => (
              <button
                key={name}
                type="button"
                className="secondary"
                onClick={() => setSpecText(JSON.stringify(preset, null, 2))}
              >
                {name}
              </button>
            ))}
          </div>
          <label>
            Card description (JSON, millimetres)
            <textarea
              value={specText}
              rows={14}
              spellCheck={false}
              onChange={(event) => setSpecText(event.target.value)}
            />
          </label>
          <p>
            A generic illustrative card, not an exact product. Animation: turntable or exploded.
          </p>
          {spec.error && <p className="error">{spec.error}</p>}
          <button
            disabled={busy || !selected || !spec.data}
            onClick={() => void act(() => aiStudioApi.gpu(selected, 'gpu_preview', spec.data!))}
          >
            Build preview
          </button>
          {(shown ? [shown] : []).map((job) => (
            <article key={job.id} aria-label={`Job ${job.id.slice(0, 8)}`}>
              <header>
                <strong>
                  {kinds[job.kind]}: {job.state.replaceAll('_', ' ')}
                </strong>
                <span>{new Date(job.createdAt).toLocaleString('en-GB')}</span>
              </header>
              {job.progress !== null && <progress max={100} value={job.progress} />}
              {job.error && <p className="error">{job.error}</p>}
              <ol>
                {job.events.map((event) => (
                  <li key={event.sequence}>{event.message}</li>
                ))}
              </ol>
              {job.artifacts.map((artifact) =>
                artifact.name.endsWith('.png') ? (
                  <img
                    key={artifact.id}
                    src={aiStudioApi.artifactUrl(artifact.id)}
                    alt={artifact.name.replace('.png', '').replace('-', ' ')}
                  />
                ) : artifact.name.endsWith('.mp4') ? (
                  <video
                    key={artifact.id}
                    src={aiStudioApi.artifactUrl(artifact.id)}
                    controls
                    loop
                  />
                ) : null,
              )}
              {job.artifacts
                .filter((artifact) => artifact.name === 'proposal.json')
                .map((artifact) => (
                  <ProposalCard
                    key={artifact.id}
                    artifactId={artifact.id}
                    onUse={(next) => setSpecText(JSON.stringify(next, null, 2))}
                  />
                ))}
              <p className="ai-files">
                {job.artifacts.map((artifact) => (
                  <a key={artifact.id} href={aiStudioApi.artifactUrl(artifact.id)} download>
                    {artifact.name}
                  </a>
                ))}
              </p>
              {job.kind === 'gpu_preview' && job.state === 'completed' && job.payload && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void act(() => aiStudioApi.gpu(job.projectId, 'gpu_render', job.payload!))
                  }
                >
                  Render video from this preview
                </button>
              )}
              {!isFinished(job.state) && job.state !== 'cancel_requested' && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => void act(() => aiStudioApi.cancel(job.id))}
                >
                  Cancel
                </button>
              )}
              {(job.state === 'failed' || job.state === 'cancelled') && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => void act(() => aiStudioApi.retry(job.id))}
                >
                  Retry
                </button>
              )}
            </article>
          ))}
          {jobs.length > 1 && (
            <details className="ai-history">
              <summary>History ({jobs.length - 1})</summary>
              <ul>
                {jobs
                  .filter((job) => job.id !== shown?.id)
                  .map((job) => (
                    <li key={job.id}>
                      <button type="button" className="secondary" onClick={() => setPicked(job.id)}>
                        <span>{jobName(job)}</span>
                        <time dateTime={job.createdAt}>
                          {new Date(job.createdAt).toLocaleString('en-GB')}
                        </time>
                      </button>
                    </li>
                  ))}
              </ul>
            </details>
          )}
        </section>
      </div>
    </main>
  );
}
