import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { freshSample } from '../../../src/data/sample';
import { DatabaseService } from '../database/database.service';
import * as schema from '../database/schema';
import { LibraryService } from './library.service';

let postgres: PGlite;
let service: LibraryService;

beforeEach(async () => {
  // PGlite runs real PostgreSQL locally for tests; it never contacts Neon.
  postgres = new PGlite();
  await postgres.exec(readFileSync('backend/migrations/0000_handy_shape.sql', 'utf8'));
  const db = drizzle(postgres, { schema });
  service = new LibraryService({ db, configured: true } as unknown as DatabaseService);
});

afterEach(async () => {
  await postgres.close();
});

describe('cloud test library', () => {
  it('stores cards separately, filters measurements and restores the complete chart', async () => {
    const video = await service.createVideoProject({ name: 'RX comparison' });
    const project = freshSample();
    project.settings.elementFonts = { title: 'georgia', gpuNames: 'helvetica' };
    project.settings.showFpsComparison = true;
    const saved = await service.saveTest({
      videoProjectId: video.id,
      name: 'Dead Space / High',
      project,
    });
    const restored = await service.getTest(saved.id);
    expect(restored.snapshot).toEqual(project);
    expect(restored.resolution).toBe(project.benchmark.resolution);
    expect(restored.graphicsSettings).toBe(project.benchmark.settings);
    const rows = await service.listResults({
      videoProjectId: video.id,
      device: project.benchmark.results[0].name,
    });
    expect(new Set(rows.map((row) => row.deviceId)).size).toBe(1);
    expect(rows.find((row) => row.metric === 'avgFps')?.value).toBe(
      project.benchmark.results[0].avgFps,
    );
    expect(await service.listResults({ benchmark: 'not-a-real-game' })).toEqual([]);
    expect((await service.listTests(video.id))[0].id).toBe(saved.id);
  });

  it('keeps versions immutable and reuses devices without merging different models', async () => {
    const video = await service.createVideoProject({ name: 'Video' });
    const project = freshSample();
    const first = await service.saveTest({ videoProjectId: video.id, name: 'First', project });
    const oldValue = project.benchmark.results[0].avgFps;
    project.benchmark.results[0].avgFps = 999.25;
    project.benchmark.results[0].name = `  ${project.benchmark.results[0].name.toUpperCase()}  `;
    await service.saveTest({ videoProjectId: video.id, name: 'Second', project });
    expect((await service.getTest(first.id)).snapshot.benchmark.results[0].avgFps).toBe(oldValue);
    expect(await drizzle(postgres).select().from(schema.devices)).toHaveLength(
      project.benchmark.results.length,
    );
    expect(await service.listTests(video.id)).toHaveLength(2);
    const backup = await service.exportVideoProject(video.id);
    expect(backup.tests).toHaveLength(2);
    expect(backup.tests[0].snapshot).toBeTruthy();
  });

  it('stores custom synthetic labels and missing or failed values safely', async () => {
    const video = await service.createVideoProject({ name: 'Synthetic' });
    const project = freshSample();
    project.benchmark.testMode = 'synthetic';
    project.benchmark.resolution = '';
    project.benchmark.settings = '';
    project.benchmark.syntheticMetrics[0].label = 'Graphics score';
    project.benchmark.results[0].syntheticValues = { 'test-1': 16777217, 'test-2': null };
    project.benchmark.results[1].status = 'failedToLaunch';
    project.benchmark.results[1].syntheticValues = { 'test-1': 999 };
    await service.saveTest({ videoProjectId: video.id, name: '3DMark', project });
    const values = await service.listResults({ videoProjectId: video.id });
    expect(
      values.find(
        (row) => row.device === project.benchmark.results[0].name && row.metric === 'test-1',
      ),
    ).toMatchObject({ label: 'Graphics score', value: 16777217, unit: 'score', resolution: '' });
    expect(values.filter((row) => row.status !== 'ok').every((row) => row.value === null)).toBe(
      true,
    );
    expect(values.some((row) => row.metric === 'avgFps')).toBe(false);
  });

  it('rejects invalid data and unknown video projects without partial records', async () => {
    await expect(service.createVideoProject({ name: ' ' })).rejects.toThrow();
    await expect(service.getTest('bad-id')).rejects.toThrow();
    await expect(
      service.saveTest({
        videoProjectId: crypto.randomUUID(),
        name: 'Missing',
        project: freshSample(),
      }),
    ).rejects.toThrow('Video project not found');
    expect(await drizzle(postgres).select().from(schema.savedTests)).toEqual([]);
    expect(await drizzle(postgres).select().from(schema.testResults)).toEqual([]);
  });

  it('rolls back the snapshot and cards when writing a metric fails', async () => {
    const video = await service.createVideoProject({ name: 'Rollback test' });
    await postgres.exec(`
      CREATE FUNCTION reject_metric() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'Simulated storage failure';
      END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER reject_metric BEFORE INSERT ON result_metrics
      FOR EACH ROW EXECUTE FUNCTION reject_metric();
    `);
    await expect(
      service.saveTest({ videoProjectId: video.id, name: 'Failed save', project: freshSample() }),
    ).rejects.toThrow();
    const db = drizzle(postgres);
    expect(await db.select().from(schema.savedTests)).toEqual([]);
    expect(await db.select().from(schema.testResults)).toEqual([]);
    expect(await db.select().from(schema.devices)).toEqual([]);
    expect(await db.select().from(schema.videoProjects)).toHaveLength(1);
  });
});
