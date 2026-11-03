import { deepStrictEqual, strictEqual, rejects } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { migrationDatabaseUrl } from '../backend/src/config/environment';
import { freshSample } from '../src/data/sample';
import type { SavedTest, SavedTestSummary, VideoProjectSummary } from '../src/models/library';
import type { ConclusionGroup } from '../src/models/conclusions';
import { conclusionSlides } from '../src/utils/conclusions';

// Exercise the same Vite proxy and NestJS endpoints used by the browser.
const apiUrl = 'http://127.0.0.1:5173/api/library';

async function request<T>(path: string, body?: unknown, method?: 'PUT'): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Library API returned HTTP ${response.status}.`);
  return response.json() as Promise<T>;
}

async function main(): Promise<void> {
  const connectionString = migrationDatabaseUrl();
  if (!connectionString) throw new Error('Configure the Neon environment first.');

  const pool = new Pool({
    connectionString,
    max: 1,
    enableChannelBinding: true,
    connectionTimeoutMillis: 15_000,
  });
  const marker = randomUUID();
  const videoName = `Temporary cloud verification ${marker}`;
  const deviceNames = [`Verification GPU A ${marker}`, `Verification GPU B ${marker}`];
  let videoId: string | undefined;

  try {
    const status = await request<{ configured: boolean; ready: boolean }>('/status');
    strictEqual(status.ready, true);
    console.log('PASS: Vite -> NestJS -> Neon connection is ready.');

    const video = await request<VideoProjectSummary>('/video-projects', { name: videoName });
    videoId = video.id;
    const databaseVideo = await pool.query('SELECT name FROM video_projects WHERE id = $1', [
      videoId,
    ]);
    strictEqual(databaseVideo.rows[0]?.name, videoName);

    const project = freshSample();
    project.benchmark.results = project.benchmark.results.slice(0, 2).map((row, index) => ({
      ...row,
      name: deviceNames[index],
      status: 'ok',
    }));
    project.settings.elementFonts = { title: 'georgia', gpuNames: 'helvetica' };
    project.settings.showFpsComparison = true;
    project.benchmark.results[0].color = '#123456';

    const first = await request<{ id: string }>('/tests', {
      videoProjectId: videoId,
      name: 'Games v1',
      project,
    });
    const restored = await request<SavedTest>(`/tests/${first.id}`);
    deepStrictEqual(restored.snapshot, project);
    console.log('PASS: game results and complete chart settings round-trip through Neon.');

    project.benchmark.results[0].avgFps = 999.25;
    await request('/tests', { videoProjectId: videoId, name: 'Games v2', project });
    const original = await request<SavedTest>(`/tests/${first.id}`);
    deepStrictEqual(original.snapshot, restored.snapshot);
    console.log('PASS: saving another version preserves the original measurements and settings.');

    project.benchmark.testMode = 'synthetic';
    project.benchmark.resolution = '';
    project.benchmark.settings = '';
    project.benchmark.syntheticMetrics[0].label = 'Graphics score';
    project.benchmark.results[0].syntheticValues = {
      'test-1': 16777217,
      'test-2': 1234.5,
      'test-3': 900,
    };
    project.benchmark.results[1].syntheticValues = {
      'test-1': 1200,
      'test-2': null,
      'test-3': 800,
    };
    const synthetic = await request<{ id: string }>('/tests', {
      videoProjectId: videoId,
      name: 'Synthetic',
      project,
    });
    deepStrictEqual((await request<SavedTest>(`/tests/${synthetic.id}`)).snapshot, project);

    const measurements = await request<
      Array<{ device: string; label: string; metric: string; value: number | null }>
    >(`/results?videoProjectId=${videoId}&device=${encodeURIComponent(deviceNames[0])}`);
    strictEqual(
      measurements.every((row) => row.device === deviceNames[0]),
      true,
    );
    strictEqual(measurements.find((row) => row.label === 'Graphics score')?.value, 16777217);
    strictEqual(measurements.length, 7); // Two FPS metrics in two versions + three synthetic metrics.
    console.log('PASS: per-card queries, custom synthetic metrics and numeric precision.');

    const versions = await request<SavedTestSummary[]>(`/tests?videoProjectId=${videoId}`);
    strictEqual(versions.length, 3);
    strictEqual(
      versions.find((test) => test.id === synthetic.id)?.metricOptions?.[0].label,
      'Graphics score',
    );

    const groupInput = {
      videoProjectId: videoId,
      name: 'Temporary conclusions',
      rowsPerSlide: 1,
      showComparison: true,
      items: [
        { savedTestId: first.id, metricKey: 'avgFps' },
        { savedTestId: synthetic.id, metricKey: 'test-2' },
      ],
    };
    const savedGroup = await request<{ id: string }>('/conclusion-groups', groupInput);
    const group = await request<ConclusionGroup>(`/conclusion-groups/${savedGroup.id}`);
    strictEqual(group.items[0].savedTestId, first.id);
    deepStrictEqual(group.items[0].test.snapshot, restored.snapshot);
    strictEqual(group.items[1].metricKey, 'test-2');
    strictEqual(conclusionSlides(group).pages.length, 2);
    await request(
      `/conclusion-groups/${group.id}`,
      { ...groupInput, revision: group.revision, name: 'Updated conclusions' },
      'PUT',
    );
    await rejects(
      () =>
        request(
          `/conclusion-groups/${group.id}`,
          { ...groupInput, revision: group.revision },
          'PUT',
        ),
      /409/,
    );
    const groups = await request<Array<{ name: string }>>(
      `/conclusion-groups?videoProjectId=${videoId}`,
    );
    strictEqual(groups[0].name, 'Updated conclusions');
    console.log(
      'PASS: conclusion groups preserve selected versions, metrics, slide order and concurrent-edit protection.',
    );

    const backup = await request<{ tests: SavedTest[]; groups: unknown[]; groupItems: unknown[] }>(
      `/video-projects/${videoId}/backup`,
    );
    strictEqual(backup.tests.length, 3);
    strictEqual(backup.groups.length, 1);
    strictEqual(backup.groupItems.length, 2);
    deepStrictEqual(backup.tests.find((test) => test.id === synthetic.id)?.snapshot, project);
    console.log('PASS: version listing and full video-project backup.');
  } finally {
    try {
      if (videoId) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          // Delete only this run\'s temporary project and uniquely named devices.
          const owned = await client.query(
            'SELECT id FROM video_projects WHERE id = $1 AND name = $2',
            [videoId, videoName],
          );
          strictEqual(owned.rowCount, 1);
          await client.query(
            'DELETE FROM conclusion_group_items WHERE group_id IN (SELECT id FROM conclusion_groups WHERE video_project_id = $1)',
            [videoId],
          );
          await client.query('DELETE FROM conclusion_groups WHERE video_project_id = $1', [
            videoId,
          ]);
          await client.query(
            `
            DELETE FROM result_metrics WHERE result_id IN (
              SELECT r.id FROM test_results r JOIN saved_tests t ON r.saved_test_id = t.id
              WHERE t.video_project_id = $1
            )`,
            [videoId],
          );
          await client.query(
            `
            DELETE FROM test_results WHERE saved_test_id IN (
              SELECT id FROM saved_tests WHERE video_project_id = $1
            )`,
            [videoId],
          );
          await client.query('DELETE FROM saved_tests WHERE video_project_id = $1', [videoId]);
          await client.query('DELETE FROM video_projects WHERE id = $1 AND name = $2', [
            videoId,
            videoName,
          ]);
          await client.query(
            `
            DELETE FROM devices WHERE name = ANY($1::text[])
            AND NOT EXISTS (SELECT 1 FROM test_results WHERE device_id = devices.id)
          `,
            [deviceNames],
          );
          await client.query('COMMIT');
          console.log('PASS: temporary verification data removed; existing user tests unchanged.');
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      }
    } finally {
      await pool.end();
    }
  }
}

void main().catch(() => {
  // Do not print raw database exceptions: they may contain credentials or SQL values.
  console.error(
    'Cloud verification failed. Check that Vite, the library API and Neon are available.',
  );
  process.exitCode = 1;
});
