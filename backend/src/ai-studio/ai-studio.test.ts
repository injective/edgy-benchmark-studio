import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assertLoopbackDatabase } from '../config/environment';
import { DatabaseService } from '../database/database.service';
import * as schema from '../database/schema';
import { localOwner, type Principal } from '../identity/identity';
import { LocalArtifactStore } from '../storage/artifact-store';
import {
  gpuSpecSchema,
  illustrativeGpu,
  propose,
  xfxDualFanGpu,
} from '../../../src/models/scene-spec';
import { demo, runJob, type Client } from '../../../workers/ai/runner';
import { toLines, toSrt, youtubeId } from '../../../src/models/transcript';
import { parseSubtitles } from '../../../workers/ai/transcribe';
import { AiStudioService } from './ai-studio.service';
import { QueueService } from './queue.service';
import { AiStudioSettings } from './settings';

const machineId = '00000000-0000-4000-8000-0000000000aa';
const stranger: Principal = {
  userId: '00000000-0000-4000-8000-0000000000b1',
  workspaceId: '00000000-0000-4000-8000-0000000000b2',
  role: 'owner',
};
let db: ReturnType<typeof drizzle<typeof schema>>;
let studio: AiStudioService;
let queue: QueueService;
let root: string;

beforeEach(async () => {
  const postgres = new PGlite();
  for (const file of readdirSync('backend/migrations')
    .filter((file) => file.endsWith('.sql'))
    .sort())
    await postgres.exec(readFileSync(`backend/migrations/${file}`, 'utf8'));
  db = drizzle(postgres, { schema });
  root = mkdtempSync(join(tmpdir(), 'edgy-ai-'));
  const database = { db, configured: true } as unknown as DatabaseService;
  const settings = {
    enabled: true,
    machineId,
    artifactRoot: root,
    leaseSeconds: 30,
  } as AiStudioSettings;
  studio = new AiStudioService(database, settings);
  queue = new QueueService(database, settings);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function queued() {
  const project = await studio.createProject(localOwner, { title: 'Demo GPU' });
  const job = await studio.enqueue(localOwner, project.id, {
    kind: 'demo',
    idempotencyKey: randomUUID(),
  });
  return { project, job };
}
const expire = () => db.update(schema.aiJobAttempts).set({ leaseUntil: new Date(0) });
const send: Client['send'] = async (path, body) => {
  const [, id, action] = path.split('/');
  return queue[action as 'heartbeat'](id, body);
};
const client: Client = {
  send,
  upload: async (path, token, content) => {
    const [, id, , name] = path.split('/');
    return queue.artifact(id, name, token, content);
  },
};

describe('AI Studio queue', () => {
  it('runs a job through the fake worker and publishes its artifact', async () => {
    const { job } = await queued();
    await runJob((await queue.claim({ machineId }))!, client, demo(1));
    const done = await studio.getJob(localOwner, job.id);
    expect(done).toMatchObject({ state: 'completed', progress: 100 });
    const file = await studio.artifact(localOwner, done.artifacts[0].id);
    expect(JSON.parse(file.content.toString()).project.title).toBe('Demo GPU');
  });

  it('hides records and files from another workspace and keeps viewers read-only', async () => {
    const { project, job } = await queued();
    await runJob((await queue.claim({ machineId }))!, client, demo(1));
    const [artifact] = (await studio.getJob(localOwner, job.id)).artifacts;
    expect(await studio.listProjects(stranger)).toEqual([]);
    await expect(studio.getJob(stranger, job.id)).rejects.toThrow('not found');
    await expect(studio.listJobs(stranger, project.id)).rejects.toThrow('not found');
    await expect(studio.cancel(stranger, job.id)).rejects.toThrow('not found');
    await expect(studio.artifact(stranger, artifact.id)).rejects.toThrow('not found');
    await expect(
      studio.createProject({ ...localOwner, role: 'viewer' }, { title: 'No' }),
    ).rejects.toThrow('read-only');
  });

  it('deduplicates submits and runs one job at a time', async () => {
    const { project, job } = await queued();
    const key = { kind: 'demo', idempotencyKey: randomUUID() };
    const second = await studio.enqueue(localOwner, project.id, key);
    expect((await studio.enqueue(localOwner, project.id, key)).id).toBe(second.id);
    expect((await queue.claim({ machineId }))!.id).toBe(job.id);
    expect(await queue.claim({ machineId })).toBeNull();
    expect(await queue.claim({ machineId: randomUUID() })).toBeNull();
  });

  it('requeues expired leases, rejects the old token and gives up after three attempts', async () => {
    const { job } = await queued();
    const first = (await queue.claim({ machineId }))!;
    await expire();
    const second = (await queue.claim({ machineId }))!;
    expect(second.id).toBe(job.id);
    await expect(queue.complete(job.id, { leaseToken: first.leaseToken })).rejects.toThrow('lease');
    await expire();
    await queue.claim({ machineId });
    await expire();
    expect(await queue.claim({ machineId })).toBeNull();
    expect((await studio.getJob(localOwner, job.id)).state).toBe('failed');
  });

  it('cancels queued and running jobs, then allows a retry with lineage', async () => {
    const { job } = await queued();
    const claimed = (await queue.claim({ machineId }))!;
    expect((await studio.cancel(localOwner, job.id)).state).toBe('cancel_requested');
    await queue.complete(job.id, { leaseToken: claimed.leaseToken });
    expect((await studio.getJob(localOwner, job.id)).state).toBe('cancelled');
    const retry = await studio.retry(localOwner, job.id, {
      kind: 'demo',
      idempotencyKey: randomUUID(),
    });
    const [row] = await db.select().from(schema.aiJobs).where(eq(schema.aiJobs.id, retry.id));
    expect(row.retryOfJobId).toBe(job.id);
    expect((await studio.cancel(localOwner, retry.id)).state).toBe('cancelled');
  });
});

describe('GPU jobs', () => {
  const request = () => ({
    kind: 'gpu_preview',
    idempotencyKey: randomUUID(),
    spec: illustrativeGpu,
  });

  it('rejects a spec that does not fit and passes a valid one to the worker', async () => {
    const project = await studio.createProject(localOwner, { title: 'Card' });
    const tooShort = { ...request(), spec: { ...illustrativeGpu, lengthMm: 200 } };
    await expect(studio.enqueue(localOwner, project.id, tooShort)).rejects.toThrow('do not fit');
    const job = await studio.enqueue(localOwner, project.id, request());
    const claimed = (await queue.claim({ machineId }))!;
    expect(claimed.payload).toEqual(illustrativeGpu);
    await runJob(claimed, client, async () => {
      throw new Error('Blender exited with code 1.');
    });
    expect(await studio.getJob(localOwner, job.id)).toMatchObject({
      state: 'failed',
      error: 'Blender exited with code 1.',
    });
    const retry = await studio.retry(localOwner, job.id, { idempotencyKey: randomUUID() });
    expect(retry).toMatchObject({ kind: 'gpu_preview', payload: illustrativeGpu });
  });

  it('refuses unknown file names', async () => {
    await queued();
    const claimed = (await queue.claim({ machineId }))!;
    expect(() =>
      queue.artifact(claimed.id, '../x', claimed.leaseToken, Buffer.from('x')),
    ).toThrow();
  });
});

describe('video transcripts', () => {
  const request = {
    url: 'https://youtu.be/dQw4w9WgXcQ',
    language: 'uk' as const,
    source: 'auto' as const,
    saveToDatabase: true,
    saveToFile: false,
  };

  it('accepts only YouTube video links', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    for (const link of [
      'https://example.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ',
      'file:///etc/passwd',
      '--exec=rm',
    ])
      expect(youtubeId(link)).toBeNull();
  });

  it('builds readable lines and SRT from subtitle events', () => {
    const events = [
      { tStartMs: 0, dDurationMs: 500, segs: [{ utf8: 'Привіт' }] },
      { tStartMs: 600, dDurationMs: 400, segs: [{ utf8: 'світ.' }] },
      { tStartMs: 1100, dDurationMs: 400, segs: [{ utf8: 'Далі' }] },
      { tStartMs: 1500, segs: [{ utf8: '\n' }] },
    ];
    const lines = toLines(parseSubtitles(JSON.stringify({ events })));
    expect(lines.map((line) => line.text)).toEqual(['Привіт світ.', 'Далі']);
    expect(toSrt(lines)).toContain('1\n00:00:00,000 --> 00:00:01,000\nПривіт світ.');
  });

  it.each([true, false])('keeps the text in the database only if asked: %s', async (keep) => {
    await studio.enqueueTranscript(localOwner, {
      ...request,
      saveToDatabase: keep,
      saveToFile: !keep,
      idempotencyKey: randomUUID(),
    });
    const claimed = (await queue.claim({ machineId }))!;
    expect(claimed.request?.url).toBe(request.url);
    const fake: Client = {
      send,
      upload: async (path, token, content) => {
        const [, id, action, name] = path.split('/');
        return action === 'transcript'
          ? queue.transcript(id, token, content)
          : queue.artifact(id, name, token, content);
      },
    };
    await runJob(claimed, fake, async (_, { saveTranscript }) => {
      await saveTranscript({
        title: 'Talk',
        source: 'tinyasr',
        segments: [{ text: 'Привіт.', start: 0, end: 1 }],
      });
      return keep ? [] : [{ name: 'transcript.txt', content: Buffer.from('Привіт.') }];
    });
    const saved = await studio.transcript(localOwner, claimed.id);
    expect(saved).toMatchObject({ state: 'completed', title: 'Talk' });
    expect(saved.text).toBe(keep ? 'Привіт.\n' : null);
    expect(saved.artifacts).toHaveLength(keep ? 0 : 1);
    expect(await studio.listTranscripts(localOwner)).toHaveLength(1);
    await expect(studio.transcript(stranger, claimed.id)).rejects.toThrow('not found');
  });
});

describe('card layout', () => {
  it('validates custom fan positions and drops them when the fan count changes', () => {
    expect(() => gpuSpecSchema.parse(xfxDualFanGpu)).not.toThrow();
    const overlapping = { ...xfxDualFanGpu.fans, positions: [0.4, 0.5] };
    expect(gpuSpecSchema.safeParse({ ...xfxDualFanGpu, fans: overlapping }).success).toBe(false);
    const seen = {
      fanCount: 3,
      fanBlades: null,
      shroudColor: null,
      accentColor: null,
      pcbColor: null,
      backplateColor: null,
      hasBackplate: null,
      notes: '',
    };
    expect(propose(xfxDualFanGpu, seen).spec.fans.positions).toBeUndefined();
    expect(propose(xfxDualFanGpu, { ...seen, fanCount: 2 }).spec.fans.positions).toHaveLength(2);
  });
});

describe('reference photos', () => {
  const jpeg = Buffer.from('ffd8ff00', 'hex');

  it('accepts real images only, stays private and reaches the lease holder', async () => {
    const project = await studio.createProject(localOwner, { title: 'Card' });
    const analyze = () => ({
      kind: 'analyze',
      idempotencyKey: randomUUID(),
      spec: illustrativeGpu,
    });
    await expect(studio.enqueue(localOwner, project.id, analyze())).rejects.toThrow('photo');
    await expect(
      studio.addReference(localOwner, project.id, 'front', Buffer.from('<svg/>')),
    ).rejects.toThrow('JPEG');
    const photo = await studio.addReference(localOwner, project.id, 'front', jpeg);
    await expect(studio.reference(stranger, photo.id)).rejects.toThrow('not found');
    await expect(studio.removeReference(stranger, photo.id)).rejects.toThrow('not found');
    await studio.enqueue(localOwner, project.id, analyze());
    const claimed = (await queue.claim({ machineId }))!;
    expect(await queue.references(claimed.id, { leaseToken: claimed.leaseToken })).toEqual({
      references: [{ view: 'front', content: jpeg.toString('base64') }],
    });
    await studio.removeReference(localOwner, photo.id);
    expect(await studio.listReferences(localOwner, project.id)).toEqual([]);
  });

  it('marks what was not seen as assumed and keeps the card buildable', () => {
    const proposal = propose(
      { ...illustrativeGpu, lengthMm: 240 },
      {
        fanCount: 3,
        fanBlades: null,
        shroudColor: '#ffffff',
        accentColor: null,
        pcbColor: null,
        backplateColor: null,
        hasBackplate: null,
        notes: '',
      },
    );
    expect(proposal.spec.fans).toEqual({ count: 3, diameterMm: 68, blades: 9 });
    expect(proposal.fromPhotos).toEqual(['fans.count', 'colors.shroud']);
    expect(proposal.assumed).toContain('lengthMm');
  });
});

describe('local boundaries', () => {
  it('refuses remote databases and artifact paths outside the root', async () => {
    expect(() => assertLoopbackDatabase('postgresql://u@127.0.0.1:5432/db')).not.toThrow();
    for (const url of [
      undefined,
      'postgresql://u:p@ep-x.neon.tech/db',
      'postgresql://u@127.0.0.1/db?host=example.com',
    ])
      expect(() => assertLoopbackDatabase(url)).toThrow('loopback');
    await expect(
      new LocalArtifactStore(() => root).put('../escape', Buffer.from('x')),
    ).rejects.toThrow('escapes');
  });
});
