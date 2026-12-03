import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { freshSample } from '../../../src/data/sample';
import { DatabaseService } from '../database/database.service';
import * as schema from '../database/schema';
import { LibraryService } from './library.service';
import { ConclusionsService } from './conclusions.service';
import { PcPresetsService } from './pc-presets.service';
import { PcLibrariesService } from './pc-libraries.service';
import { hardwarePreset, visualPreset } from '../../../src/models/pc-preset-libraries';
import { freshPcConfig } from '../../../src/models/pc-config';
import { ALL_METRICS, conclusionSlides } from '../../../src/utils/conclusions';

let postgres: PGlite;
let service: LibraryService;
let conclusions: ConclusionsService;
let pcPresets: PcPresetsService;
let pcLibraries: PcLibrariesService;

beforeEach(async () => {
  // PGlite runs real PostgreSQL locally for tests; it never contacts Neon.
  postgres = new PGlite();
  for (const file of readdirSync('backend/migrations')
    .filter((file) => file.endsWith('.sql'))
    .sort()) {
    await postgres.exec(readFileSync(`backend/migrations/${file}`, 'utf8'));
  }
  const db = drizzle(postgres, { schema });
  service = new LibraryService({ db, configured: true } as unknown as DatabaseService);
  conclusions = new ConclusionsService({ db, configured: true } as unknown as DatabaseService);
  pcPresets = new PcPresetsService({ db, configured: true } as unknown as DatabaseService);
  pcLibraries = new PcLibrariesService({ db, configured: true } as unknown as DatabaseService);
});

describe('independent PC libraries', () => {
  it('isolates hardware and visual documents, including revision checks and copies', async () => {
    const document = freshPcConfig();
    document.components[0].value = 'Processor stored only in hardware';
    const hardware = await pcLibraries.save('hardware', { document: hardwarePreset(document) });
    const visual = await pcLibraries.save('visual', { document: visualPreset(document, 'Design') });
    expect((await pcLibraries.get('hardware', hardware.id)).document).not.toHaveProperty('colors');
    expect((await pcLibraries.get('visual', visual.id)).document).not.toHaveProperty('components');
    expect(await pcLibraries.list('hardware')).toHaveLength(1);
    expect(await pcLibraries.list('visual')).toHaveLength(1);
    await expect(pcLibraries.get('hardware', visual.id)).rejects.toThrow('not found');
    document.components[0].value = 'Updated';
    const updated = await pcLibraries.save(
      'hardware',
      { document: hardwarePreset(document), revision: 1 },
      hardware.id,
    );
    expect(updated.revision).toBe(2);
    await expect(
      pcLibraries.save(
        'hardware',
        { document: hardwarePreset(document), revision: 1 },
        hardware.id,
      ),
    ).rejects.toThrow('changed elsewhere');
    expect((await pcLibraries.get('visual', visual.id)).revision).toBe(1);
    await pcLibraries.save('hardware', { document: hardwarePreset(document) });
    expect(await pcLibraries.list('hardware')).toHaveLength(2);
    await expect(pcLibraries.save('visual', { document })).rejects.toThrow();
    expect(() => pcLibraries.list('unknown')).toThrow();
  });

  it('migrates legacy presets without losing originals or copying hardware into designs', async () => {
    const document = freshPcConfig();
    const empty = await pcPresets.save({ document: { ...document, name: 'Empty design' } });
    document.components[0].value = 'Keep this processor';
    const original = await pcPresets.save({ document });
    const migration = readFileSync('backend/migrations/0003_glamorous_yellowjacket.sql', 'utf8');
    await postgres.exec(migration.slice(migration.indexOf('--> statement-breakpoint')));
    expect(await pcLibraries.list('visual')).toHaveLength(2);
    expect(await pcLibraries.list('hardware')).toHaveLength(1);
    expect((await pcLibraries.get('visual', empty.id)).document).toEqual(
      visualPreset({ ...document, components: freshPcConfig().components }, 'Empty design'),
    );
    expect((await pcPresets.get(original.id)).document).toEqual(document);
    const [hardware] = await pcLibraries.list('hardware');
    expect((await pcLibraries.get('hardware', hardware.id)).document).toEqual(
      hardwarePreset(document),
    );
  });
});

describe('PC configuration presets', () => {
  it('persists hardware and visual design, edits with revision checks and supports copies', async () => {
    const document = freshPcConfig();
    document.name = 'Test system';
    document.components[0].value = 'My processor';
    document.components[2].details = '32 GB · dual channel';
    document.colors.background = '#123456';
    document.fonts.title = 'neue-thin';
    const created = await pcPresets.save({ document });
    expect((await pcPresets.get(created.id)).document).toEqual(document);
    const listed = await pcPresets.list();
    expect(listed[0].name).toBe('Test system');
    expect(listed[0]).not.toHaveProperty('document');
    document.components[0].value = 'Updated processor';
    const updated = await pcPresets.save({ document, revision: 1 }, created.id);
    expect(updated.revision).toBe(2);
    await expect(pcPresets.save({ document, revision: 1 }, created.id)).rejects.toThrow(
      'changed elsewhere',
    );
    const copy = await pcPresets.save({ document });
    expect(copy.id).not.toBe(created.id);
    expect(await pcPresets.list()).toHaveLength(2);
    expect((await pcPresets.get(created.id)).document.components[0].value).toBe(
      'Updated processor',
    );
  });
  it('rejects invalid design payloads, duplicate component IDs and invalid IDs', async () => {
    const document = freshPcConfig();
    document.colors.text = 'not-a-color';
    await expect(pcPresets.save({ document })).rejects.toThrow('six-digit');
    const duplicated = freshPcConfig();
    duplicated.components[1].id = duplicated.components[0].id;
    await expect(pcPresets.save({ document: duplicated })).rejects.toThrow('unique');
    await expect(pcPresets.get('wrong')).rejects.toThrow('Invalid preset ID');
    expect(await pcPresets.list()).toEqual([]);
  });
});

describe('conclusion groups', () => {
  it('saves all synthetic metrics and restores one grouped program block', async () => {
    const video = await service.createVideoProject({ name: 'AI comparison' });
    const project = freshSample();
    project.benchmark.testMode = 'synthetic';
    project.benchmark.syntheticMetrics = [
      { id: 'single', label: 'Single Precision Score', color: '#fecd8c' },
      { id: 'half', label: 'Half Precision Score', color: '#b9c089' },
      { id: 'quantized', label: 'Quantized Score', color: '#89aef5' },
    ];
    const test = await service.saveTest({
      videoProjectId: video.id,
      name: 'Geekbench AI',
      project,
    });
    const input = {
      videoProjectId: video.id,
      name: 'All AI scores',
      rowsPerSlide: 3,
      items: [{ savedTestId: test.id, metricKey: ALL_METRICS }],
    };
    const saved = await conclusions.save(input);
    const group = await conclusions.get(saved.id);
    expect(group.items).toHaveLength(1);
    expect(group.items[0].metricKey).toBe(ALL_METRICS);
    expect(
      conclusionSlides(group)
        .pages.flat()
        .map((row) => row.metricKey),
    ).toEqual([ALL_METRICS]);
    const backup = await service.exportVideoProject(video.id);
    expect(backup.groupItems[0].metricKey).toBe(ALL_METRICS);
  });
  it('stores ordered references to exact versions, includes them in backups and checks update revisions', async () => {
    const video = await service.createVideoProject({ name: 'Summary video' });
    const project = freshSample();
    const first = await service.saveTest({ videoProjectId: video.id, name: 'Game v1', project });
    project.benchmark.results[0].avgFps = 500;
    const second = await service.saveTest({ videoProjectId: video.id, name: 'Game v2', project });
    const input = {
      videoProjectId: video.id,
      name: 'All games',
      rowsPerSlide: 4,
      showComparison: true,
      items: [
        { savedTestId: second.id, metricKey: 'low1Fps' },
        { savedTestId: first.id, metricKey: 'avgFps' },
      ],
    };
    const saved = await conclusions.save(input);
    const group = await conclusions.get(saved.id);
    expect(group.items.map((item) => item.savedTestId)).toEqual([second.id, first.id]);
    expect(group.items[1].test.snapshot.benchmark.results[0].avgFps).not.toBe(500);
    await conclusions.save(
      { ...input, name: 'Updated', items: input.items.slice(1) },
      saved.id,
      group.revision,
    );
    await expect(conclusions.save(input, saved.id, group.revision)).rejects.toThrow(
      'changed elsewhere',
    );
    expect((await conclusions.get(saved.id)).items).toHaveLength(1);
    const backup = await service.exportVideoProject(video.id);
    expect(backup.formatVersion).toBe(2);
    expect(backup.groups).toHaveLength(1);
    expect(backup.groupItems[0].savedTestId).toBe(first.id);
    expect((await conclusions.list(video.id))[0].name).toBe('Updated');
  });

  it('rejects cross-project references, duplicate versions and unavailable metrics', async () => {
    const video = await service.createVideoProject({ name: 'One' });
    const other = await service.createVideoProject({ name: 'Two' });
    const test = await service.saveTest({
      videoProjectId: video.id,
      name: 'Game',
      project: freshSample(),
    });
    const item = { savedTestId: test.id, metricKey: 'avgFps' };
    const input = { videoProjectId: video.id, name: 'Group', rowsPerSlide: 3, items: [item] };
    await expect(conclusions.save({ ...input, videoProjectId: other.id })).rejects.toThrow(
      'belong to this video',
    );
    await expect(conclusions.save({ ...input, items: [item, item] })).rejects.toThrow('only once');
    await expect(
      conclusions.save({ ...input, items: [{ ...item, metricKey: 'missing' }] }),
    ).rejects.toThrow('unavailable');
    expect(await conclusions.list(video.id)).toEqual([]);
  });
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
