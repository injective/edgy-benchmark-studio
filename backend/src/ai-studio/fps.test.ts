import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseReading, summarise, withoutMisreads } from '../../../src/models/fps';
import { toBlackOnWhite } from '../../../workers/ai/fps';
import type { DatabaseService } from '../database/database.service';
import * as schema from '../database/schema';
import { localOwner } from '../identity/identity';
import { AiStudioService } from './ai-studio.service';
import { FpsService } from './fps.service';
import { QueueService } from './queue.service';
import type { AiStudioSettings } from './settings';

describe('overlay readings', () => {
  it('parses numbers and rejects what cannot be a frame rate', () => {
    expect(['144\n', ' 60', '', '0', '14400'].map(parseReading)).toEqual([
      144,
      60,
      null,
      null,
      null,
    ]);
  });

  it('drops lost or doubled digits but keeps real drops', () => {
    expect(withoutMisreads([144, 141, 14, 143, 95, 140, 1440])).toEqual([
      144,
      141,
      null,
      143,
      95,
      140,
      null,
    ]);
  });

  it('averages the readings and takes the 1% low from its own area', () => {
    const report = summarise(['100', '110', '', '120'], ['80', '82', '', '81'], 5);
    expect(report).toMatchObject({ average: 110, min: 100, max: 120, onePercentLow: 81 });
    expect(report.read).toBe(3);
    expect(report.samples.map((sample) => sample.time)).toEqual([5, 5.25, 5.5, 5.75]);
    expect(report.warnings).toHaveLength(1);
    expect(summarise(['60'], null, 0).onePercentLow).toBeNull();
    expect(() => summarise(['', ''], null, 0)).toThrow('No number');
  });

  it('turns bright or dark coloured text into black on white', () => {
    for (const [text, background] of [
      [
        [0, 230, 0],
        [30, 20, 10],
      ],
      [
        [10, 10, 10],
        [240, 240, 240],
      ],
    ]) {
      const rgb = new Uint8Array([...text, ...background, ...background, ...background]);
      const pgm = toBlackOnWhite(rgb, 4, 1);
      const [, width, height] = pgm.toString('latin1', 0, 20).split(/\s+/).map(Number);
      const row = pgm.subarray(pgm.length - width * height + 24 * width + 24);
      expect([...row.subarray(0, 4)]).toEqual([0, 255, 255, 255]);
    }
  });
});

const hasFfmpeg = (() => {
  try {
    execFileSync(process.env.FFMPEG_BIN || 'ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

describe.skipIf(!hasFfmpeg)('video uploads and FPS jobs', () => {
  const machineId = '00000000-0000-4000-8000-0000000000aa';
  const area = { x: 0.1, y: 0.1, width: 0.2, height: 0.1 };
  let fps: FpsService;
  let queue: QueueService;
  let root: string;

  beforeEach(async () => {
    const postgres = new PGlite();
    for (const file of readdirSync('backend/migrations')
      .filter((file) => file.endsWith('.sql'))
      .sort())
      await postgres.exec(readFileSync(`backend/migrations/${file}`, 'utf8'));
    root = mkdtempSync(join(tmpdir(), 'edgy-fps-test-'));
    const database = { db: drizzle(postgres, { schema }) } as unknown as DatabaseService;
    const settings = {
      enabled: true,
      machineId,
      artifactRoot: join(root, 'store'),
      leaseSeconds: 30,
    } as AiStudioSettings;
    fps = new FpsService(database, settings, new AiStudioService(database, settings));
    queue = new QueueService(database, settings);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  function recording() {
    const path = join(root, 'clip.mkv');
    execFileSync(process.env.FFMPEG_BIN || 'ffmpeg', [
      ...['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=30:duration=2', path],
    ]);
    return readFileSync(path);
  }

  it('stores a video, shows a frame, queues the job and deletes the copy', async () => {
    const name = encodeURIComponent('Мій тест.mkv');
    const video = await fps.addVideo(localOwner, name, Readable.from([recording()]));
    expect(video).toMatchObject({ name: 'Мій тест.mkv', width: 320, height: 240 });
    expect((await fps.frame(localOwner, video.id, '1')).subarray(0, 2).toString('hex')).toBe(
      'ffd8',
    );

    const request = { videoId: video.id, fps: area, low: null, from: 0, to: 2 };
    await fps.enqueue(localOwner, { ...request, idempotencyKey: randomUUID() });
    const claimed = await queue.claim({ machineId });
    expect(claimed?.fps).toMatchObject({ videoName: 'Мій тест.mkv', videoKey: video.storageKey });

    await fps.removeVideo(localOwner, video.id);
    expect(existsSync(join(root, 'store', video.storageKey))).toBe(false);
    expect((await fps.listResults(localOwner))[0].payload).toMatchObject({ videoId: video.id });
  });

  it('refuses files that are not videos and leaves nothing behind', async () => {
    const playlist = Buffer.from('#EXTM3U\nhttp://example.invalid/a.ts\n');
    await expect(fps.addVideo(localOwner, 'a.m3u8', Readable.from([playlist]))).rejects.toThrow(
      'Choose a video',
    );
    await expect(fps.addVideo(localOwner, 'a.mp4', Readable.from([playlist]))).rejects.toThrow(
      'could not be read',
    );
    expect(readdirSync(join(root, 'store', localOwner.workspaceId, 'videos'))).toEqual([]);
  });
});
