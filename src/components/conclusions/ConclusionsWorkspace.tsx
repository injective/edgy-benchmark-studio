import { useEffect, useMemo, useState } from 'react';
import type {
  ConclusionGroup,
  ConclusionGroupInput,
  ConclusionGroupSummary,
} from '../../models/conclusions';
import type { SavedTest, SavedTestSummary, VideoProjectSummary } from '../../models/library';
import { libraryApi } from '../../state/library-api';
import { ALL_METRICS, conclusionSlides } from '../../utils/conclusions';
import { ConclusionPresentation } from './ConclusionPresentation';
import { Field } from '../editor/Fields';
import './conclusions.css';

const selectionKey = 'benchmark-summary-selection';
function readSelection(): { videoId: string; groupId: string } {
  try {
    const value = JSON.parse(sessionStorage.getItem(selectionKey) ?? '{}');
    return {
      videoId: typeof value.videoId === 'string' ? value.videoId : '',
      groupId: typeof value.groupId === 'string' ? value.groupId : '',
    };
  } catch {
    return { videoId: '', groupId: '' };
  }
}
function rememberSelection(videoId: string, groupId = '') {
  try {
    sessionStorage.setItem(selectionKey, JSON.stringify({ videoId, groupId }));
  } catch {
    /* Storage can be unavailable. */
  }
}

export function ConclusionsWorkspace() {
  const [initialSelection] = useState(readSelection);
  const [videos, setVideos] = useState<VideoProjectSummary[]>([]);
  const [videoId, setVideoId] = useState(initialSelection.videoId);
  const [tests, setTests] = useState<SavedTestSummary[]>([]);
  const [groups, setGroups] = useState<ConclusionGroupSummary[]>([]);
  const [opened, setOpened] = useState<ConclusionGroup | null>(null);
  const [preview, setPreview] = useState<ConclusionGroup | null>(null);
  const [items, setItems] = useState<ConclusionGroupInput['items']>([]);
  const [name, setName] = useState('Performance summary');
  const [rowsPerSlide, setRowsPerSlide] = useState(6);
  const [showComparison, setShowComparison] = useState(true);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [snapshots, setSnapshots] = useState<Record<string, SavedTest>>({});
  const [draftId] = useState(() => crypto.randomUUID());

  function applyGroup(group: ConclusionGroup) {
    setOpened(group);
    setPreview(group);
    setName(group.name);
    setRowsPerSlide(group.rowsPerSlide);
    setShowComparison(group.showComparison);
    setItems(group.items.map(({ savedTestId, metricKey }) => ({ savedTestId, metricKey })));
    setPage(0);
    setDirty(false);
    rememberSelection(group.videoProjectId, group.id);
  }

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
      .then(async ([tests, groups]) => {
        if (!cancelled) {
          setTests(tests);
          setGroups(groups);
          if (
            videoId === initialSelection.videoId &&
            groups.some((group) => group.id === initialSelection.groupId)
          ) {
            const group = await libraryApi.group(initialSelection.groupId);
            if (!cancelled) applyGroup(group);
          }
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

  const loadedTests = useMemo(
    () => ({
      ...snapshots,
      ...Object.fromEntries((preview?.items ?? []).map((item) => [item.savedTestId, item.test])),
    }),
    [snapshots, preview],
  );

  useEffect(() => {
    let cancelled = false;
    const missing = items.filter((item) => !loadedTests[item.savedTestId]);
    if (!missing.length) return;
    void Promise.all(missing.map((item) => libraryApi.test(item.savedTestId)))
      .then((tests) => {
        if (!cancelled)
          setSnapshots((current) => ({
            ...current,
            ...Object.fromEntries(tests.map((test) => [test.id, test])),
          }));
      })
      .catch(() => {
        if (!cancelled)
          setMessage(
            'Could not load measurements for the preview. Check the library API and select the test again.',
          );
      });
    return () => {
      cancelled = true;
    };
  }, [items, loadedTests]);

  function resetGroup() {
    setOpened(null);
    setPreview(null);
    setItems([]);
    setName('Performance summary');
    setRowsPerSlide(4);
    setShowComparison(true);
    setPage(0);
    setDirty(false);
  }

  function markChanged() {
    setDirty(true);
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
      applyGroup(group);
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
      rememberSelection(videoId, group.id);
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

  const livePreview = useMemo<ConclusionGroup | null>(() => {
    if (
      !items.length ||
      !Number.isInteger(rowsPerSlide) ||
      rowsPerSlide < 1 ||
      rowsPerSlide > 8 ||
      items.some((item) => !loadedTests[item.savedTestId])
    )
      return null;
    return {
      id: opened?.id ?? draftId,
      videoProjectId: videoId,
      name: name.trim() || 'Performance summary',
      rowsPerSlide,
      showComparison,
      revision: opened?.revision ?? 1,
      createdAt: opened?.createdAt ?? '',
      updatedAt: opened?.updatedAt ?? '',
      items: items.map((item) => ({ ...item, test: loadedTests[item.savedTestId] })),
    };
  }, [items, rowsPerSlide, loadedTests, opened, draftId, videoId, name, showComparison]);
  const slides = livePreview ? conclusionSlides(livePreview) : null;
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
                rememberSelection(event.target.value);
                setSnapshots({});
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
                    ) {
                      resetGroup();
                      rememberSelection(videoId);
                    }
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
              <p>
                All metrics groups every parameter under each graphics card in one program block.
              </p>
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
                          {(test?.metricOptions?.length ?? 2) > 1 && (
                            <option value={ALL_METRICS}>All metrics</option>
                          )}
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
        {livePreview && slides ? (
          <>
            <div className="conclusions-slide-toolbar">
              <button
                disabled={busy || page === 0}
                onClick={() => setPage((current) => current - 1)}
              >
                ← Previous slide
              </button>
              <span>
                Slide {page + 1} / {slides.pages.length} · up to {slides.rowsPerSlide} tests per
                slide
              </span>
              <button
                disabled={busy || page >= slides.pages.length - 1}
                onClick={() => setPage((current) => current + 1)}
              >
                Next slide →
              </button>
            </div>
            <ConclusionPresentation
              key={`${livePreview.id}:${livePreview.revision}`}
              group={livePreview}
              page={page}
            />
            <p>
              Each test has its own scale. Games and synthetic scores are not averaged together.
              Colors follow the first selected appearance of each model.
            </p>
            {dirty && (
              <p role="status">
                Preview includes unsaved changes. Save the group to keep them in the cloud.
              </p>
            )}
            {slides.rowsPerSlide < livePreview.rowsPerSlide && (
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
              {items.length
                ? 'Loading selected measurements… Check that Tests per slide is between 1 and 8.'
                : 'Select a video project and test versions, or open a saved group to preview its slides. Changes stay local until you save.'}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
