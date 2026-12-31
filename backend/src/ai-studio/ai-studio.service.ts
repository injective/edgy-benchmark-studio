import { randomUUID } from 'node:crypto';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  isFinished,
  jobInputSchema,
  maxReferenceBytes,
  maxReferences,
  referenceViewSchema,
  projectInputSchema,
  retrySchema,
  type AiStatus,
} from '../../../src/models/ai-studio.js';
import { transcriptRequestSchema } from '../../../src/models/transcript.js';
import type { GpuSpec } from '../../../src/models/scene-spec.js';
import { DatabaseService } from '../database/database.service.js';
import * as schema from '../database/schema.js';
import { requireAccess, type Principal } from '../identity/identity.js';
import { LocalArtifactStore } from '../storage/artifact-store.js';
import { AiStudioSettings } from './settings.js';

const {
  aiTranscripts,
  aiReferences,
  aiProjects,
  aiJobs,
  aiJobEvents,
  aiArtifacts,
  aiJobAttempts,
  aiWorkers,
} = schema;

export function valid<T extends z.ZodType>(type: T, value: unknown): z.output<T> {
  const result = type.safeParse(value);
  if (!result.success) throw new BadRequestException(result.error.issues[0].message);
  return result.data;
}
export const validId = (id: string) => valid(z.uuid('Invalid ID.'), id);

@Injectable()
export class AiStudioService {
  private bootstrapped = new Set<string>();

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AiStudioSettings) private readonly settings: AiStudioSettings,
  ) {}

  /** Idempotently creates the principal's user, workspace and membership. */
  async bootstrap(principal: Principal) {
    const key = `${principal.workspaceId}:${principal.userId}`;
    if (this.bootstrapped.has(key)) return;
    await this.database.db.transaction(async (tx) => {
      await tx
        .insert(schema.users)
        .values({ id: principal.userId, displayName: 'Local owner' })
        .onConflictDoNothing();
      await tx
        .insert(schema.workspaces)
        .values({ id: principal.workspaceId, name: 'Local workspace' })
        .onConflictDoNothing();
      await tx
        .insert(schema.workspaceMemberships)
        .values({
          workspaceId: principal.workspaceId,
          userId: principal.userId,
          role: principal.role,
        })
        .onConflictDoNothing();
    });
    this.bootstrapped.add(key);
  }

  async status(): Promise<AiStatus> {
    if (!this.settings.enabled) return { enabled: false, workerOnline: false };
    const [worker] = await this.database.db
      .select()
      .from(aiWorkers)
      .where(eq(aiWorkers.machineId, this.settings.machineId));
    return {
      enabled: true,
      workerOnline: !!worker && Date.now() - worker.lastSeenAt.getTime() < 15_000,
    };
  }

  async listProjects(principal: Principal) {
    requireAccess(principal, 'read');
    return this.database.db
      .select()
      .from(aiProjects)
      .where(eq(aiProjects.workspaceId, principal.workspaceId))
      .orderBy(desc(aiProjects.createdAt));
  }

  async createProject(principal: Principal, body: unknown) {
    requireAccess(principal, 'write');
    const input = valid(projectInputSchema, body);
    await this.bootstrap(principal);
    const [project] = await this.database.db
      .insert(aiProjects)
      .values({ ...input, workspaceId: principal.workspaceId, createdBy: principal.userId })
      .returning();
    return project;
  }

  private async project(principal: Principal, id: string) {
    const [project] = await this.database.db
      .select()
      .from(aiProjects)
      .where(
        and(eq(aiProjects.id, validId(id)), eq(aiProjects.workspaceId, principal.workspaceId)),
      );
    if (!project) throw new NotFoundException('Project not found.');
    return project;
  }

  private async job(principal: Principal, id: string) {
    const [job] = await this.database.db
      .select()
      .from(aiJobs)
      .where(and(eq(aiJobs.id, validId(id)), eq(aiJobs.workspaceId, principal.workspaceId)));
    if (!job) throw new NotFoundException('Job not found.');
    return job;
  }

  private get store() {
    return new LocalArtifactStore(() => this.settings.artifactRoot);
  }

  async listReferences(principal: Principal, projectId: string) {
    requireAccess(principal, 'read');
    await this.project(principal, projectId);
    return this.database.db
      .select({ id: aiReferences.id, view: aiReferences.view, bytes: aiReferences.bytes })
      .from(aiReferences)
      .where(eq(aiReferences.projectId, projectId))
      .orderBy(asc(aiReferences.createdAt));
  }

  async addReference(principal: Principal, projectId: string, view: unknown, content: unknown) {
    requireAccess(principal, 'write');
    const side = valid(referenceViewSchema, view);
    if (!Buffer.isBuffer(content) || !content.length || content.length > maxReferenceBytes)
      throw new BadRequestException('Send a JPEG or PNG photo up to 3 MB.');
    // Trust the bytes, not the file name or the declared type.
    const mime =
      content.subarray(0, 3).toString('hex') === 'ffd8ff'
        ? 'image/jpeg'
        : content.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
          ? 'image/png'
          : null;
    if (!mime) throw new BadRequestException('Only JPEG and PNG photos are accepted.');
    await this.project(principal, projectId);
    if ((await this.listReferences(principal, projectId)).length >= maxReferences)
      throw new BadRequestException(`A project holds at most ${maxReferences} photos.`);
    const id = randomUUID();
    const key = [principal.workspaceId, projectId, 'references', id].join('/');
    const stored = await this.store.put(key, content);
    await this.database.db.insert(aiReferences).values({
      ...stored,
      id,
      mime,
      projectId,
      view: side,
      storageKey: key,
      workspaceId: principal.workspaceId,
      machineId: this.settings.machineId,
    });
    return { id, view: side, bytes: stored.bytes };
  }

  private async referenceRow(principal: Principal, id: string) {
    const [row] = await this.database.db
      .select()
      .from(aiReferences)
      .where(
        and(
          eq(aiReferences.id, validId(id)),
          eq(aiReferences.workspaceId, principal.workspaceId),
          eq(aiReferences.machineId, this.settings.machineId),
        ),
      );
    if (!row) throw new NotFoundException('Photo not found.');
    return row;
  }

  async reference(principal: Principal, id: string) {
    requireAccess(principal, 'read');
    const row = await this.referenceRow(principal, id);
    return { mime: row.mime, content: await this.store.get(row.storageKey) };
  }

  async removeReference(principal: Principal, id: string) {
    requireAccess(principal, 'write');
    const row = await this.referenceRow(principal, id);
    await this.database.db.delete(aiReferences).where(eq(aiReferences.id, row.id));
    await this.store.remove(row.storageKey);
    return { ok: true };
  }

  async listJobs(principal: Principal, projectId: string) {
    requireAccess(principal, 'read');
    await this.project(principal, projectId);
    return this.database.db
      .select()
      .from(aiJobs)
      .where(and(eq(aiJobs.projectId, projectId), eq(aiJobs.workspaceId, principal.workspaceId)))
      .orderBy(desc(aiJobs.createdAt))
      .limit(20);
  }

  async enqueue(principal: Principal, projectId: string, body: unknown, retryOfJobId?: string) {
    requireAccess(principal, 'write');
    const input = valid(jobInputSchema, body);
    await this.project(principal, projectId);
    if (input.kind === 'analyze' && !(await this.listReferences(principal, projectId)).length)
      throw new BadRequestException('Add at least one photo first.');
    const [created] = await this.database.db
      .insert(aiJobs)
      .values({
        kind: input.kind,
        idempotencyKey: input.idempotencyKey,
        payload: input.kind === 'demo' ? null : input.spec,
        projectId,
        retryOfJobId,
        workspaceId: principal.workspaceId,
        requestedBy: principal.userId,
        machineId: this.settings.machineId,
        state: 'queued',
      })
      .onConflictDoNothing()
      .returning();
    if (created) return created;
    const [existing] = await this.database.db
      .select()
      .from(aiJobs)
      .where(
        and(
          eq(aiJobs.workspaceId, principal.workspaceId),
          eq(aiJobs.idempotencyKey, input.idempotencyKey),
        ),
      );
    return existing;
  }

  async enqueueTranscript(principal: Principal, body: unknown, retryOfJobId?: string) {
    requireAccess(principal, 'write');
    const request = valid(transcriptRequestSchema, body);
    const { idempotencyKey } = valid(retrySchema, body);
    await this.bootstrap(principal);
    const [created] = await this.database.db
      .insert(aiJobs)
      .values({
        kind: 'transcribe',
        idempotencyKey,
        payload: request,
        retryOfJobId,
        workspaceId: principal.workspaceId,
        requestedBy: principal.userId,
        machineId: this.settings.machineId,
        state: 'queued',
      })
      .onConflictDoNothing()
      .returning();
    if (created) return created;
    const [existing] = await this.database.db
      .select()
      .from(aiJobs)
      .where(
        and(
          eq(aiJobs.workspaceId, principal.workspaceId),
          eq(aiJobs.idempotencyKey, idempotencyKey),
        ),
      );
    return existing;
  }

  async listTranscripts(principal: Principal) {
    requireAccess(principal, 'read');
    return this.database.db
      .select({
        id: aiJobs.id,
        state: aiJobs.state,
        createdAt: aiJobs.createdAt,
        request: aiJobs.payload,
        title: aiTranscripts.title,
      })
      .from(aiJobs)
      .leftJoin(aiTranscripts, eq(aiTranscripts.jobId, aiJobs.id))
      .where(and(eq(aiJobs.workspaceId, principal.workspaceId), eq(aiJobs.kind, 'transcribe')))
      .orderBy(desc(aiJobs.createdAt))
      .limit(50);
  }

  async transcript(principal: Principal, id: string) {
    const job = await this.getJob(principal, id);
    if (job.kind !== 'transcribe') throw new NotFoundException('Transcript not found.');
    const [row] = await this.database.db
      .select()
      .from(aiTranscripts)
      .where(eq(aiTranscripts.jobId, job.id));
    return {
      ...job,
      request: job.payload,
      title: row?.title ?? null,
      source: row?.source ?? null,
      text: row?.text ?? null,
    };
  }

  async getJob(principal: Principal, id: string) {
    requireAccess(principal, 'read');
    const job = await this.job(principal, id);
    const events = await this.database.db
      .select()
      .from(aiJobEvents)
      .where(eq(aiJobEvents.jobId, job.id))
      .orderBy(asc(aiJobEvents.sequence));
    // Only the successful attempt publishes files.
    const artifacts =
      job.state === 'completed'
        ? await this.database.db
            .select({ id: aiArtifacts.id, name: aiArtifacts.name, bytes: aiArtifacts.bytes })
            .from(aiArtifacts)
            .innerJoin(aiJobAttempts, eq(aiArtifacts.attemptId, aiJobAttempts.id))
            .where(and(eq(aiArtifacts.jobId, job.id), eq(aiJobAttempts.attempt, job.attempts)))
        : [];
    return { ...job, events, artifacts };
  }

  async cancel(principal: Principal, id: string) {
    requireAccess(principal, 'write');
    const job = await this.job(principal, id);
    // One statement, so a concurrent claim or completion cannot be overwritten.
    await this.database.db
      .update(aiJobs)
      .set({
        state: sql`case when ${aiJobs.state} = 'queued' then 'cancelled' else 'cancel_requested' end`,
      })
      .where(
        and(eq(aiJobs.id, job.id), sql`${aiJobs.state} not in ('completed','cancelled','failed')`),
      );
    return this.job(principal, id);
  }

  async retry(principal: Principal, id: string, body: unknown) {
    requireAccess(principal, 'write');
    const job = await this.job(principal, id);
    if (!isFinished(job.state) || job.state === 'completed')
      throw new BadRequestException('Only failed or cancelled jobs can be retried.');
    // A retry repeats the original request; the client only supplies a new key.
    const { idempotencyKey } = valid(retrySchema, body);
    if (job.kind === 'transcribe')
      return this.enqueueTranscript(principal, { ...job.payload, idempotencyKey }, job.id);
    if (job.kind === 'fps') {
      const [created] = await this.database.db
        .insert(aiJobs)
        .values({
          kind: 'fps',
          idempotencyKey,
          payload: job.payload,
          retryOfJobId: job.id,
          workspaceId: job.workspaceId,
          requestedBy: principal.userId,
          machineId: this.settings.machineId,
          state: 'queued',
        })
        .returning();
      return created;
    }
    const request = { kind: job.kind, spec: job.payload as GpuSpec, idempotencyKey };
    return this.enqueue(principal, job.projectId!, request, job.id);
  }

  async artifact(principal: Principal, id: string) {
    requireAccess(principal, 'read');
    const [artifact] = await this.database.db
      .select({ name: aiArtifacts.name, key: aiArtifacts.storageKey })
      .from(aiArtifacts)
      .innerJoin(aiJobs, eq(aiArtifacts.jobId, aiJobs.id))
      .where(
        and(
          eq(aiArtifacts.id, validId(id)),
          eq(aiArtifacts.workspaceId, principal.workspaceId),
          eq(aiArtifacts.machineId, this.settings.machineId),
          eq(aiJobs.state, 'completed'),
        ),
      );
    if (!artifact) throw new NotFoundException('Artifact not found.');
    return { name: artifact.name, content: await this.store.get(artifact.key) };
  }
}
