import { useEffect, useState } from 'react';
import { parseProject, type Project } from '../../models/project';
import type { SavedTestSummary, VideoProjectSummary } from '../../models/library';
import { libraryApi } from '../../state/library-api';
import { Field } from './Fields';
import './test-library.css';

interface TestLibraryProps {
  project: Project;
  invalid: boolean;
  onOpen: (project: Project) => void;
}

export function TestLibrary({ project, invalid, onOpen }: TestLibraryProps) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [videoProjects, setVideoProjects] = useState<VideoProjectSummary[]>([]);
  const [videoProjectId, setVideoProjectId] = useState('');
  const [newVideoName, setNewVideoName] = useState('');
  const [versionName, setVersionName] = useState('');
  const [tests, setTests] = useState<SavedTestSummary[]>([]);
  const [search, setSearch] = useState('');

  async function connect() {
    setBusy(true);
    try {
      const status = await libraryApi.status();
      setReady(status.ready);
      if (!status.ready) {
        setMessage(
          'Add the Neon connection to .env.local or .env, then restart the library API. See docs/neon-setup.md.',
        );
        return;
      }
      const videos = await libraryApi.videoProjects();
      setVideoProjects(videos);
      setVideoProjectId((current) =>
        videos.some((video) => video.id === current) ? current : (videos[0]?.id ?? ''),
      );
      setMessage('Connected. Save versions here; editor autosave stays on this device.');
    } catch (error) {
      setReady(false);
      setMessage(error instanceof Error ? error.message : 'Could not connect to the library.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void connect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setTests([]);
    if (ready && videoProjectId) {
      void libraryApi
        .tests(videoProjectId)
        .then((items) => {
          if (!cancelled) setTests(items);
        })
        .catch((error) => {
          if (!cancelled)
            setMessage(error instanceof Error ? error.message : 'Could not load tests.');
        });
    }
    return () => {
      cancelled = true;
    };
  }, [ready, videoProjectId]);

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Library action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function createVideo() {
    await runAction(async () => {
      const video = await libraryApi.createVideoProject(newVideoName);
      setVideoProjects((current) => [video, ...current]);
      setVideoProjectId(video.id);
      setNewVideoName('');
      setMessage('Video project created. You can now save tests into it.');
    });
  }

  async function saveVersion() {
    await runAction(async () => {
      await libraryApi.save(videoProjectId, versionName.trim() || project.benchmark.game, project);
      setTests(await libraryApi.tests(videoProjectId));
      setMessage('New version saved in Neon, including every card and all chart settings.');
    });
  }

  async function openTest(id: string) {
    await runAction(async () => {
      const test = await libraryApi.test(id);
      onOpen(parseProject(test.snapshot));
      setVersionName(test.name);
      setMessage(
        'Saved test opened with its original chart settings. Further edits create a new version when saved.',
      );
    });
  }

  async function downloadBackup() {
    await runAction(async () => {
      const data = await libraryApi.backup(videoProjectId);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `video-project-${videoProjectId}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Backup downloaded with all saved versions in this video project.');
    });
  }

  const filteredTests = tests.filter((test) =>
    `${test.name} ${test.benchmarkName} ${test.resolution} ${test.graphicsSettings}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <section className="test-library">
      <details>
        <summary>Cloud test library</summary>
        <p role="status" className="library-message">
          {message || 'Connecting to the library…'}
        </p>
        <button className="secondary full" disabled={busy} onClick={() => void connect()}>
          Reconnect to library
        </button>
        {ready && (
          <>
            <Field label="Video project">
              <select
                value={videoProjectId}
                disabled={busy}
                onChange={(event) => setVideoProjectId(event.target.value)}
              >
                <option value="">Select a video project</option>
                {videoProjects.map((video) => (
                  <option key={video.id} value={video.id}>
                    {video.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="New video project">
              <input
                value={newVideoName}
                maxLength={160}
                onChange={(event) => setNewVideoName(event.target.value)}
                placeholder="RX 470 vs RX 570 · November"
              />
            </Field>
            <button
              className="secondary full"
              disabled={busy || !newVideoName.trim()}
              onClick={() => void createVideo()}
            >
              Create video project
            </button>
            <Field label="Saved version name">
              <input
                value={versionName}
                maxLength={160}
                placeholder={project.benchmark.game}
                onChange={(event) => setVersionName(event.target.value)}
              />
            </Field>
            <button
              className="primary full"
              disabled={busy || invalid || !videoProjectId}
              onClick={() => void saveVersion()}
            >
              Save new test version
            </button>
            <button
              className="secondary full"
              disabled={busy || !videoProjectId}
              onClick={() => void downloadBackup()}
            >
              Download video project backup
            </button>
            <Field label="Find saved tests">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Game, resolution, settings…"
              />
            </Field>
            <p className="library-message">
              Opening a version replaces the current editor. Export unsaved work first.
            </p>
            <ul className="library-tests">
              {filteredTests.map((test) => (
                <li key={test.id}>
                  <strong>{test.name}</strong>
                  <span>
                    {[test.testMode, test.resolution, test.graphicsSettings]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <time dateTime={test.createdAt}>{new Date(test.createdAt).toLocaleString()}</time>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => void openTest(test.id)}
                  >
                    Open version
                  </button>
                </li>
              ))}
            </ul>
            {videoProjectId && !tests.length && <p>No saved tests in this video project yet.</p>}
          </>
        )}
      </details>
    </section>
  );
}
