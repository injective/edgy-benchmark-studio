import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  isFinished,
  jobInputSchema,
  projectInputSchema,
  retrySchema,
  type AiStatus,
} from '../../../src/models/ai-studio.js';
import { DatabaseService } from '../database/database.service.js';
import * as schema from '../database/schema.js';
import { requireAccess, type Principal } from '../identity/identity.js';
import { LocalArtifactStore } from '../storage/artifact-store.js';
import { AiStudioSettings } from './settings.js';

const { aiProjects, aiJobs, aiJobEvents, aiArtifacts, aiJobAttempts, aiWorkers } = schema;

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
    const request = { kind: job.kind, spec: job.payload, idempotencyKey };
    return this.enqueue(principal, job.projectId, request, job.id);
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
    const store = new LocalArtifactStore(() => this.settings.artifactRoot);
    return { name: artifact.name, content: await store.get(artifact.key) };
  }
}
