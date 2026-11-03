import { useEffect, useState } from 'react';
import type {
  ConclusionGroup,
  ConclusionGroupInput,
  ConclusionGroupSummary,
} from '../../models/conclusions';
import type { SavedTestSummary, VideoProjectSummary } from '../../models/library';
import { libraryApi } from '../../state/library-api';
import { conclusionSlides } from '../../utils/conclusions';
import { exportConclusionPNG } from '../../utils/export-conclusions';
import { ConclusionChart } from '../chart/ConclusionChart';
import { Field } from '../editor/Fields';
import './conclusions.css';

export function ConclusionsWorkspace() {
  const [videos, setVideos] = useState<VideoProjectSummary[]>([]);
  const [videoId, setVideoId] = useState('');
  const [tests, setTests] = useState<SavedTestSummary[]>([]);
  const [groups, setGroups] = useState<ConclusionGroupSummary[]>([]);
  const [opened, setOpened] = useState<ConclusionGroup | null>(null);
  const [preview, setPreview] = useState<ConclusionGroup | null>(null);
  const [items, setItems] = useState<ConclusionGroupInput['items']>([]);
  const [name, setName] = useState('Performance summary');
  const [rowsPerSlide, setRowsPerSlide] = useState(4);
  const [showComparison, setShowComparison] = useState(false);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    void libraryApi
      .videoProjects()
      .then((videos) => {
        if (!cancelled) setVideos(videos);
      })
      .catch(() => {
        if (!cancelled) setMessage('Start the library API to load video projects.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!videoId) return;
    setLoading(true);
    void Promise.all([libraryApi.tests(videoId), libraryApi.groups(videoId)])
      .then(([tests, groups]) => {
        if (!cancelled) {
          setTests(tests);
          setGroups(groups);
        }
      })
      .catch(() => {
        if (!cancelled)
          setMessage(
            'Could not load saved tests and groups. Check the library API and database migrations.',
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [videoId]);

  function resetGroup() {
    setOpened(null);
    setPreview(null);
    setItems([]);
    setName('Performance summary');
    setRowsPerSlide(4);
    setShowComparison(false);
    setPage(0);
    setDirty(false);
  }

  function markChanged() {
    setDirty(true);
    setPreview(null);
    setPage(0);
  }

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function openGroup(id: string) {
    if (dirty && !window.confirm('Discard unsaved changes to this conclusion group?')) return;
    await runAction(async () => {
      const group = await libraryApi.group(id);
      setOpened(group);
      setPreview(group);
      setName(group.name);
      setRowsPerSlide(group.rowsPerSlide);
      setShowComparison(group.showComparison);
      setItems(group.items.map(({ savedTestId, metricKey }) => ({ savedTestId, metricKey })));
      setPage(0);
      setDirty(false);
      setMessage('Group opened with its selected test versions.');
    });
  }

  async function saveGroup(asCopy: boolean) {
    await runAction(async () => {
      const saved = await libraryApi.saveGroup(
        { videoProjectId: videoId, name, rowsPerSlide, showComparison, items },
        !asCopy && opened ? opened : undefined,
      );
      const group = await libraryApi.group(saved.id);
      setOpened(group);
      setPreview(group);
      setGroups(await libraryApi.groups(videoId));
      setDirty(false);
      setPage(0);
      setMessage('Group saved in Neon. Slides are ready to export.');
    });
  }

  function moveItem(index: number, direction: number) {
    const next = [...items];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
    markChanged();
  }

  const slides = preview ? conclusionSlides(preview) : null;
  const filteredTests = tests.filter((test) =>
    `${test.name} ${test.benchmarkName} ${test.resolution} ${test.graphicsSettings}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const disabled = busy || loading;

  return (
    <main className="conclusions-workspace">
      <aside className="panel conclusions-controls">
        <div className="panel-heading">
          <h2>Conclusion groups</h2>
        </div>
        <div className="panel-body">
          <p>
            Create a group from saved test versions. Choose one version per test to avoid counting
            repeats.
          </p>
          <Field label="Summary video project">
            <select
              value={videoId}
              disabled={disabled}
              onChange={(event) => {
                if (dirty && !window.confirm('Discard unsaved changes to this conclusion group?'))
                  return;
                setVideoId(event.target.value);
                setTests([]);
                setGroups([]);
                setMessage('');
                resetGroup();
              }}
            >
              <option value="">Select a video project</option>
              {videos.map((video) => (
                <option key={video.id} value={video.id}>
                  {video.name}
                </option>
              ))}
            </select>
          </Field>
          <p role="status">{message || (loading ? 'Loading…' : '')}</p>
          {videoId && (
            <fieldset disabled={disabled} className="conclusion-fields">
              <Field label="Saved conclusion group">
                <select
                  value={opened?.id ?? ''}
                  onChange={(event) => {
                    if (event.target.value) void openGroup(event.target.value);
                    else if (
                      !dirty ||
                      window.confirm('Discard unsaved changes to this conclusion group?')
                    )
                      resetGroup();
                  }}
                >
                  <option value="">New group</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Conclusion group name">
                <input
                  value={name}
                  maxLength={160}
                  onChange={(event) => {
                    setName(event.target.value);
                    markChanged();
                  }}
                />
              </Field>
              <Field label="Tests per slide">
                <input
                  type="number"
                  min="1"
                  max="8"
                  step="1"
                  value={rowsPerSlide}
                  onChange={(event) => {
                    setRowsPerSlide(Number(event.target.value));
                    markChanged();
                  }}
                />
              </Field>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={showComparison}
                  onChange={(event) => {
                    setShowComparison(event.target.checked);
                    markChanged();
                  }}
                />{' '}
                Show difference within each test (%)
              </label>
              <Field label="Find tests for summary">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Game, resolution, settings…"
                />
              </Field>
              <div className="summary-candidates">
                {filteredTests.map((test) => (
                  <label className="summary-candidate" key={test.id}>
                    <input
                      type="checkbox"
                      checked={items.some((item) => item.savedTestId === test.id)}
                      disabled={
                        items.length >= 100 && !items.some((item) => item.savedTestId === test.id)
                      }
                      onChange={(event) => {
                        setItems((current) =>
                          event.target.checked
                            ? [
                                ...current,
                                {
                                  savedTestId: test.id,
                                  metricKey: test.metricOptions?.[0]?.key ?? 'avgFps',
                                },
                              ]
                            : current.filter((item) => item.savedTestId !== test.id),
                        );
                        markChanged();
                      }}
                    />
                    <span>
                      <strong>{test.name}</strong>
                      <small>
                        {[
                          test.testMode,
                          test.resolution,
                          test.graphicsSettings,
                          new Date(test.createdAt).toLocaleString(),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </span>
                  </label>
                ))}
                {!loading && !tests.length && <p>Save tests in the Cloud test library first.</p>}
              </div>
              <h3>Selected tests · {items.length}</h3>
              <ol className="summary-selection">
                {items.map((item, index) => {
                  const test = tests.find((test) => test.id === item.savedTestId);
                  return (
                    <li key={item.savedTestId}>
                      <strong>{test?.name ?? 'Saved test'}</strong>
                      <Field label={`Metric for selected test ${index + 1}`}>
                        <select
                          value={item.metricKey}
                          onChange={(event) => {
                            setItems((current) =>
                              current.map((selected) =>
                                selected.savedTestId === item.savedTestId
                                  ? { ...selected, metricKey: event.target.value }
                                  : selected,
                              ),
                            );
                            markChanged();
                          }}
                        >
                          {(
                            test?.metricOptions ?? [
                              { key: 'avgFps', label: 'Average FPS' },
                              { key: 'low1Fps', label: '1% Low FPS' },
                            ]
                          ).map((metric) => (
                            <option key={metric.key} value={metric.key}>
                              {metric.label}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <div className="summary-row-actions">
                        <button
                          disabled={index === 0}
                          aria-label={`Move summary test ${index + 1} up`}
                          onClick={() => moveItem(index, -1)}
                        >
                          ↑
                        </button>
                        <button
                          disabled={index === items.length - 1}
                          aria-label={`Move summary test ${index + 1} down`}
                          onClick={() => moveItem(index, 1)}
                        >
                          ↓
                        </button>
                        <button
                          onClick={() => {
                            setItems((current) =>
                              current.filter(
                                (selected) => selected.savedTestId !== item.savedTestId,
                              ),
                            );
                            markChanged();
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <button
                className="primary full"
                disabled={
                  !name.trim() ||
                  !items.length ||
                  !Number.isInteger(rowsPerSlide) ||
                  rowsPerSlide < 1 ||
                  rowsPerSlide > 8
                }
                onClick={() => void saveGroup(false)}
              >
                {opened ? 'Save group changes' : 'Save conclusion group'}
              </button>
              {opened && (
                <button
                  className="secondary full"
                  disabled={
                    !name.trim() ||
                    !items.length ||
                    !Number.isInteger(rowsPerSlide) ||
                    rowsPerSlide < 1 ||
                    rowsPerSlide > 8
                  }
                  onClick={() => void saveGroup(true)}
                >
                  Save as new group
                </button>
              )}
            </fieldset>
          )}
        </div>
      </aside>
      <section className="conclusions-preview">
        {preview && slides ? (
          <>
            <div className="conclusions-slide-toolbar">
              <button
                disabled={busy || page === 0}
                onClick={() => setPage((current) => current - 1)}
              >
                ← Previous slide
              </button>
              <span>
                Slide {page + 1} / {slides.pages.length} · {slides.rowsPerSlide} tests per slide
              </span>
              <button
                disabled={busy || page >= slides.pages.length - 1}
                onClick={() => setPage((current) => current + 1)}
              >
                Next slide →
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await exportConclusionPNG(preview, page);
                    setMessage('Slide exported as a 1920 × 1080 PNG.');
                  })
                }
              >
                Export slide PNG
              </button>
            </div>
            <div className="conclusions-chart">
              <ConclusionChart group={preview} page={page} />
            </div>
            <p>
              Each test has its own scale. Games and synthetic scores are not averaged together.
              Colors follow the first selected appearance of each model.
            </p>
            {slides.rowsPerSlide < preview.rowsPerSlide && (
              <p>
                More models need more vertical space, so this group uses {slides.rowsPerSlide} tests
                per slide.
              </p>
            )}
          </>
        ) : (
          <div className="conclusions-empty">
            <h2>All your tests, ready for conclusions</h2>
            <p>
              Select a video project, choose test versions and save a group to preview its slides.
              Changes to a group stay local until you save.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
