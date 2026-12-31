import { useEffect, useState, type FormEvent } from 'react';
import type { AiStatus } from '../../models/ai-studio';
import {
  transcriptLanguages,
  youtubeId,
  type TranscriptDetails,
  type TranscriptRequest,
  type TranscriptSummary,
} from '../../models/transcript';
import { aiStudioApi } from '../../state/ai-studio-api';
import './transcripts.css';

const languages = { uk: 'Ukrainian', en: 'English', ru: 'Russian' };
const isDone = (state: string) => ['completed', 'failed', 'cancelled'].includes(state);
const message = (error: unknown) => (error instanceof Error ? error.message : 'Request failed.');
const name = (item: TranscriptSummary) =>
  `${item.title || item.request.url}${
    item.state === 'completed' ? '' : ` (${item.state.replaceAll('_', ' ')})`
  }`;

export function TranscriptsWorkspace({ active }: { active: boolean }) {
  const [status, setStatus] = useState<AiStatus>();
  const [items, setItems] = useState<TranscriptSummary[]>([]);
  // Empty means "follow the newest transcript".
  const [picked, setPicked] = useState('');
  const [shown, setShown] = useState<TranscriptDetails>();
  const [draft, setDraft] = useState<TranscriptRequest>({
    url: '',
    language: 'uk',
    source: 'auto',
    saveToDatabase: true,
    saveToFile: false,
  });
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
          const list = await aiStudioApi.transcripts();
          const current = picked || list[0]?.id;
          const details = current ? await aiStudioApi.transcript(current) : undefined;
          if (stopped) return;
          setItems(list);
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

  function submit(event: FormEvent) {
    event.preventDefault();
    void act(async () => {
      await aiStudioApi.createTranscript(draft);
      setDraft({ ...draft, url: '' });
    });
  }

  if (!status?.enabled)
    return (
      <main className="transcripts">
        <section className="panel">
          <h2>Transcripts are not running</h2>
          <p>
            {error ||
              (status ? 'This server runs without the local profile.' : 'Checking the API…')}
          </p>
          <p>
            Run <code>npm run transcribe:setup</code> once, then <code>npm run start:local-ai</code>
            .
          </p>
        </section>
      </main>
    );

  const valid = youtubeId(draft.url) !== null && (draft.saveToDatabase || draft.saveToFile);
  return (
    <main className="transcripts">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="panel">
        <h2>New transcript</h2>
        <p role="status">{status.workerOnline ? 'Worker online' : 'Worker offline'}</p>
        <form onSubmit={submit}>
          <label>
            YouTube link
            <input
              type="url"
              required
              value={draft.url}
              placeholder="https://www.youtube.com/watch?v=…"
              onChange={(event) => setDraft({ ...draft, url: event.target.value })}
            />
          </label>
          <label>
            Language spoken in the video
            <select
              value={draft.language}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  language: event.target.value as TranscriptRequest['language'],
                })
              }
            >
              {transcriptLanguages.map((language) => (
                <option key={language} value={language}>
                  {languages[language]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Text source
            <select
              value={draft.source}
              onChange={(event) =>
                setDraft({ ...draft, source: event.target.value as TranscriptRequest['source'] })
              }
            >
              <option value="auto">Author's subtitles, else the local model</option>
              <option value="model">Always the local model (TinyASR)</option>
            </select>
          </label>
          <fieldset>
            <legend>Save the text to</legend>
            {(
              [
                ['saveToDatabase', 'Database'],
                ['saveToFile', 'Files (.txt and .srt)'],
              ] as const
            ).map(([field, label]) => (
              <label key={field}>
                <input
                  type="checkbox"
                  checked={draft[field]}
                  onChange={(event) => setDraft({ ...draft, [field]: event.target.checked })}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <button disabled={busy || !valid}>Transcribe</button>
        </form>
      </section>
      {shown && (
        <section className="panel" aria-label="Transcript">
          <h2>{shown.title || shown.request.url}</h2>
          <p>
            {shown.state.replaceAll('_', ' ')} · {new Date(shown.createdAt).toLocaleString('en-GB')}
            {shown.source &&
              ` · ${shown.source === 'subtitles' ? "author's subtitles" : 'TinyASR'}`}
          </p>
          {shown.progress !== null && !isDone(shown.state) && (
            <progress max={100} value={shown.progress} />
          )}
          {shown.error && <p className="error">{shown.error}</p>}
          {!isDone(shown.state) && <p>{shown.events.at(-1)?.message}</p>}
          {shown.text && <textarea readOnly rows={16} value={shown.text} aria-label="Text" />}
          <p className="transcript-files">
            {shown.artifacts.map((artifact) => (
              <a key={artifact.id} href={aiStudioApi.artifactUrl(artifact.id)} download>
                {artifact.name}
              </a>
            ))}
          </p>
          {!isDone(shown.state) && shown.state !== 'cancel_requested' && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void act(() => aiStudioApi.cancel(shown.id))}
            >
              Cancel
            </button>
          )}
          {(shown.state === 'failed' || shown.state === 'cancelled') && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void act(() => aiStudioApi.retry(shown.id))}
            >
              Retry
            </button>
          )}
        </section>
      )}
      {items.length > 1 && (
        <details className="panel">
          <summary>History ({items.length - 1})</summary>
          <ul>
            {items
              .filter((item) => item.id !== shown?.id)
              .map((item) => (
                <li key={item.id}>
                  <button type="button" className="secondary" onClick={() => setPicked(item.id)}>
                    <span>{name(item)}</span>
                    <time dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleString('en-GB')}
                    </time>
                  </button>
                </li>
              ))}
          </ul>
        </details>
      )}
    </main>
  );
}
