import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import {
  activeStates,
  artifactNameSchema,
  claimSchema,
  failureSchema,
  leaseSchema,
  progressSchema,
  type ClaimedJob,
} from '../../../src/models/ai-studio.js';
import {
  toText,
  transcriptResultSchema,
  type TranscriptRequest,
} from '../../../src/models/transcript.js';
import type { FpsJobPayload } from '../../../src/models/fps.js';
import type { GpuSpec } from '../../../src/models/scene-spec.js';
import { DatabaseService } from '../database/database.service.js';
import * as schema from '../database/schema.js';
import { LocalArtifactStore } from '../storage/artifact-store.js';
import { valid, validId } from './ai-studio.service.js';
import { AiStudioSettings } from './settings.js';

const {
  aiTranscripts,
  aiReferences,
  aiProjects,
  aiJobs,
  aiJobAttempts,
  aiJobEvents,
  aiArtifacts,
  aiWorkers,
} = schema;
const maxAttempts = 3;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
type Transaction = Parameters<Parameters<DatabaseService['db']['transaction']>[0]>[0];

async function addEvent(tx: Transaction, jobId: string, message: string) {
  const [{ next }] = await tx
    .select({ next: sql<number>`coalesce(max(${aiJobEvents.sequence}), 0) + 1`.mapWith(Number) })
    .from(aiJobEvents)
    .where(eq(aiJobEvents.jobId, jobId));
  await tx.insert(aiJobEvents).values({ jobId, sequence: next, message });
}

@Injectable()
export class QueueService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AiStudioSettings) private readonly settings: AiStudioSettings,
  ) {}

  /** Requeues or finishes jobs whose worker stopped renewing its lease. */
  private async recover(tx: Transaction, machineId: string) {
    const stale = await tx
      .select({ job: aiJobs, attemptId: aiJobAttempts.id })
      .from(aiJobs)
      .innerJoin(
        aiJobAttempts,
        and(eq(aiJobAttempts.jobId, aiJobs.id), eq(aiJobAttempts.attempt, aiJobs.attempts)),
      )
      .where(
        and(
          eq(aiJobs.machineId, machineId),
          inArray(aiJobs.state, [...activeStates]),
          sql`${aiJobAttempts.leaseUntil} < now()`,
        ),
      )
      .for('update');
    for (const { job, attemptId } of stale) {
      const state =
        job.state === 'cancel_requested'
          ? 'cancelled'
          : job.attempts >= maxAttempts
            ? 'failed'
            : 'queued';
      await tx
        .update(aiJobs)
        .set({
          state,
          progress: null,
          error: state === 'failed' ? 'The worker stopped responding.' : null,
        })
        .where(eq(aiJobs.id, job.id));
      await tx
        .update(aiJobAttempts)
        .set({ endedAt: sql`now()` })
        .where(eq(aiJobAttempts.id, attemptId));
      await addEvent(tx, job.id, `Lease expired; job is ${state}.`);
    }
  }

  async claim(body: unknown): Promise<ClaimedJob | null> {
    const { machineId } = valid(claimSchema, body);
    return this.database.db.transaction(async (tx) => {
      // Serialises claims per machine, so only one heavy job runs at a time.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${machineId}))`);
      await tx
        .insert(aiWorkers)
        .values({ machineId, lastSeenAt: new Date() })
        .onConflictDoUpdate({ target: aiWorkers.machineId, set: { lastSeenAt: new Date() } });
      await this.recover(tx, machineId);
      const [busy] = await tx
        .select({ id: aiJobs.id })
        .from(aiJobs)
        .where(and(eq(aiJobs.machineId, machineId), inArray(aiJobs.state, [...activeStates])))
        .limit(1);
      if (busy) return null;
      const [job] = await tx
        .select()
        .from(aiJobs)
        .where(and(eq(aiJobs.machineId, machineId), eq(aiJobs.state, 'queued')))
        .orderBy(asc(aiJobs.createdAt))
        .limit(1)
        .for('update', { skipLocked: true });
      if (!job) return null;
      const leaseToken = randomBytes(32).toString('hex');
      const attempt = job.attempts + 1;
      await tx
        .update(aiJobs)
        .set({ state: 'planning', attempts: attempt })
        .where(eq(aiJobs.id, job.id));
      await tx.insert(aiJobAttempts).values({
        jobId: job.id,
        attempt,
        leaseTokenHash: hash(leaseToken),
        leaseUntil: this.leaseEnd(),
      });
      await addEvent(tx, job.id, `Attempt ${attempt} started.`);
      const [project] = job.projectId
        ? await tx.select().from(aiProjects).where(eq(aiProjects.id, job.projectId))
        : [];
      const { title = '', vendor = '', model = '', brief = '' } = project ?? {};
      const transcribing = job.kind === 'transcribe';
      return {
        id: job.id,
        projectId: job.projectId,
        kind: job.kind,
        payload: transcribing || job.kind === 'fps' ? null : (job.payload as GpuSpec | null),
        fps: job.kind === 'fps' ? (job.payload as FpsJobPayload) : undefined,
        request: transcribing ? (job.payload as TranscriptRequest) : undefined,
        leaseToken,
        leaseSeconds: this.settings.leaseSeconds,
        project: { title, vendor, model, brief },
      };
    });
  }

  private leaseEnd() {
    return new Date(Date.now() + this.settings.leaseSeconds * 1000);
  }

  /** Runs `action` only for the holder of the current, unexpired lease. */
  private owned<T>(
    id: string,
    token: string,
    action: (
      tx: Transaction,
      job: typeof aiJobs.$inferSelect,
      attempt: typeof aiJobAttempts.$inferSelect,
    ) => Promise<T>,
  ) {
    return this.database.db.transaction(async (tx) => {
      const [job] = await tx
        .select()
        .from(aiJobs)
        .where(eq(aiJobs.id, validId(id)))
        .for('update');
      const [attempt] = job
        ? await tx
            .select()
            .from(aiJobAttempts)
            .where(and(eq(aiJobAttempts.jobId, job.id), eq(aiJobAttempts.attempt, job.attempts)))
        : [];
      if (
        !attempt ||
        attempt.endedAt ||
        attempt.leaseTokenHash !== hash(token) ||
        attempt.leaseUntil.getTime() < Date.now()
      )
        throw new ConflictException('This lease is no longer valid.');
      return action(tx, job, attempt);
    });
  }

  heartbeat(id: string, body: unknown) {
    const { leaseToken } = valid(leaseSchema, body);
    return this.owned(id, leaseToken, async (tx, job, attempt) => {
      await tx
        .update(aiJobAttempts)
        .set({ leaseUntil: this.leaseEnd() })
        .where(eq(aiJobAttempts.id, attempt.id));
      await tx
        .update(aiWorkers)
        .set({ lastSeenAt: new Date() })
        .where(eq(aiWorkers.machineId, job.machineId));
      return { cancelRequested: job.state === 'cancel_requested' };
    });
  }

  progress(id: string, body: unknown) {
    const input = valid(progressSchema, body);
    return this.owned(id, input.leaseToken, async (tx, job) => {
      if (job.state === 'cancel_requested') return { cancelRequested: true };
      await tx
        .update(aiJobs)
        .set({ state: input.stage, progress: input.progress })
        .where(eq(aiJobs.id, job.id));
      if (input.message) await addEvent(tx, job.id, input.message);
      return { cancelRequested: false };
    });
  }

  artifact(id: string, fileName: string, token: unknown, content: unknown) {
    const name = valid(artifactNameSchema, fileName);
    const { leaseToken } = valid(leaseSchema, { leaseToken: token });
    if (!Buffer.isBuffer(content) || !content.length)
      throw new BadRequestException('Send the file as application/octet-stream.');
    return this.owned(id, leaseToken, async (tx, job, attempt) => {
      const key = [job.workspaceId, job.projectId ?? (job.kind === 'fps' ? 'fps' : 'transcripts'), job.id, attempt.id, name].join(
        '/',
      );
      const store = new LocalArtifactStore(() => this.settings.artifactRoot);
      const stored = await store.put(key, content);
      await tx
        .insert(aiArtifacts)
        .values({
          ...stored,
          workspaceId: job.workspaceId,
          jobId: job.id,
          attemptId: attempt.id,
          machineId: job.machineId,
          name,
          storageKey: key,
        })
        .onConflictDoUpdate({ target: [aiArtifacts.attemptId, aiArtifacts.name], set: stored });
      return { ok: true };
    });
  }

  /** The recognised text of a transcription job, sent by the lease holder. */
  transcript(id: string, token: unknown, content: unknown) {
    const { leaseToken } = valid(leaseSchema, { leaseToken: token });
    if (!Buffer.isBuffer(content)) throw new BadRequestException('Send the transcript as bytes.');
    let body: unknown;
    try {
      body = JSON.parse(content.toString('utf8'));
    } catch {
      throw new BadRequestException('The transcript is not valid JSON.');
    }
    const result = valid(transcriptResultSchema, body);
    return this.owned(id, leaseToken, async (tx, job) => {
      if (job.kind !== 'transcribe') throw new BadRequestException('Not a transcription job.');
      const request = job.payload as TranscriptRequest;
      const row = {
        title: result.title,
        source: result.source,
        text: request.saveToDatabase ? toText(result.segments) : null,
        segments: request.saveToDatabase ? result.segments : null,
      };
      await tx
        .insert(aiTranscripts)
        .values({
          ...row,
          workspaceId: job.workspaceId,
          jobId: job.id,
          url: request.url,
          language: request.language,
        })
        .onConflictDoUpdate({ target: aiTranscripts.jobId, set: row });
      return { ok: true };
    });
  }

  /** Photos of the claimed job's project, for the lease holder only. */
  references(id: string, body: unknown) {
    const { leaseToken } = valid(leaseSchema, body);
    return this.owned(id, leaseToken, async (tx, job) => {
      const rows = await tx
        .select()
        .from(aiReferences)
        .where(
          and(
            eq(aiReferences.projectId, job.projectId!),
            eq(aiReferences.machineId, job.machineId),
          ),
        )
        .orderBy(asc(aiReferences.createdAt));
      const store = new LocalArtifactStore(() => this.settings.artifactRoot);
      return {
        references: await Promise.all(
          rows.map(async (row) => ({
            view: row.view,
            content: (await store.get(row.storageKey)).toString('base64'),
          })),
        ),
      };
    });
  }

  /** Ends the attempt. A pending cancellation always wins over success or failure. */
  private finish(id: string, token: string, state: 'completed' | 'failed', error?: string) {
    return this.owned(id, token, async (tx, job, attempt) => {
      const result = job.state === 'cancel_requested' ? 'cancelled' : state;
      await tx
        .update(aiJobs)
        .set({
          state: result,
          progress: result === 'completed' ? 100 : null,
          error: result === 'failed' ? (error ?? 'Job failed.') : null,
        })
        .where(eq(aiJobs.id, job.id));
      await tx
        .update(aiJobAttempts)
        .set({ endedAt: sql`now()` })
        .where(eq(aiJobAttempts.id, attempt.id));
      await addEvent(tx, job.id, `Job ${result}.`);
      return { state: result };
    });
  }

  complete(id: string, body: unknown) {
    return this.finish(id, valid(leaseSchema, body).leaseToken, 'completed');
  }

  fail(id: string, body: unknown) {
    const { leaseToken, error } = valid(failureSchema, body);
    return this.finish(id, leaseToken, 'failed', error);
  }
}
