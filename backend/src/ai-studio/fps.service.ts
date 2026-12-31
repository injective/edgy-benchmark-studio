import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { retrySchema } from '../../../src/models/ai-studio.js';
import { fpsRequestSchema, maxVideoBytes, videoExtensions } from '../../../src/models/fps.js';
import { DatabaseService } from '../database/database.service.js';
import * as schema from '../database/schema.js';
import { requireAccess, type Principal } from '../identity/identity.js';
import { AiStudioService, valid, validId } from './ai-studio.service.js';
import { AiStudioSettings } from './settings.js';
import { frameAt, probeVideo } from './video.js';

const { aiVideos, aiJobs } = schema;

@Injectable()
export class FpsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AiStudioSettings) private readonly settings: AiStudioSettings,
    @Inject(AiStudioService) private readonly studio: AiStudioService,
  ) {}

  /** Streams an upload to disk; recordings are far too large to hold in memory. */
  async addVideo(principal: Principal, fileName: unknown, content: Readable) {
    requireAccess(principal, 'write');
    let name = '';
    try {
      name = decodeURIComponent(String(fileName ?? '')).slice(-200);
    } catch {
      // Falls through to the extension check.
    }
    const extension = extname(name).slice(1).toLowerCase();
    if (!(videoExtensions as readonly string[]).includes(extension))
      throw new BadRequestException(`Choose a video: ${videoExtensions.join(', ')}.`);
    await this.studio.bootstrap(principal);
    const id = randomUUID();
    const key = [principal.workspaceId, 'videos', `${id}.${extension}`].join('/');
    const target = join(this.settings.artifactRoot, key);
    const partial = `${target}.part`;
    await mkdir(dirname(target), { recursive: true });
    let bytes = 0;
    const limit = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        bytes += chunk.length;
        done(bytes > maxVideoBytes ? new Error('too large') : null, chunk);
      },
    });
    try {
      await pipeline(content, limit, createWriteStream(partial));
      const info = await probeVideo(partial);
      await rename(partial, target);
      const [row] = await this.database.db
        .insert(aiVideos)
        .values({
          ...info,
          id,
          name,
          bytes,
          storageKey: key,
          workspaceId: principal.workspaceId,
          machineId: this.settings.machineId,
        })
        .returning();
      return row;
    } catch {
      await rm(partial, { force: true });
      await rm(target, { force: true });
      throw new BadRequestException(
        bytes > maxVideoBytes
          ? 'The video is larger than 20 GB.'
          : 'This file could not be read as a video.',
      );
    }
  }

  listVideos(principal: Principal) {
    requireAccess(principal, 'read');
    return this.database.db
      .select()
      .from(aiVideos)
      .where(
        and(
          eq(aiVideos.workspaceId, principal.workspaceId),
          eq(aiVideos.machineId, this.settings.machineId),
        ),
      )
      .orderBy(desc(aiVideos.createdAt))
      .limit(20);
  }

  private async video(principal: Principal, id: string) {
    const [row] = await this.database.db
      .select()
      .from(aiVideos)
      .where(
        and(
          eq(aiVideos.id, validId(id)),
          eq(aiVideos.workspaceId, principal.workspaceId),
          eq(aiVideos.machineId, this.settings.machineId),
        ),
      );
    if (!row) throw new NotFoundException('Video not found.');
    return { ...row, path: join(this.settings.artifactRoot, row.storageKey) };
  }

  async frame(principal: Principal, id: string, time: unknown) {
    requireAccess(principal, 'read');
    const video = await this.video(principal, id);
    const seconds = Math.min(Math.max(Number(time) || 0, 0), Math.max(video.duration - 0.1, 0));
    await stat(video.path).catch(() => {
      throw new NotFoundException('The video file is gone.');
    });
    return frameAt(video.path, seconds);
  }

  /** Removes the app's copy of the video. Finished results stay. */
  async removeVideo(principal: Principal, id: string) {
    requireAccess(principal, 'write');
    const video = await this.video(principal, id);
    await this.database.db.delete(aiVideos).where(eq(aiVideos.id, video.id));
    await rm(video.path, { force: true });
    return { ok: true };
  }

  async enqueue(principal: Principal, body: unknown, retryOfJobId?: string) {
    requireAccess(principal, 'write');
    const request = valid(fpsRequestSchema, body);
    const { idempotencyKey } = valid(retrySchema, body);
    const video = await this.video(principal, request.videoId);
    if (request.from >= video.duration)
      throw new BadRequestException('The range starts after the video ends.');
    const [created] = await this.database.db
      .insert(aiJobs)
      .values({
        kind: 'fps',
        idempotencyKey,
        payload: { ...request, videoName: video.name, videoKey: video.storageKey },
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

  listResults(principal: Principal) {
    requireAccess(principal, 'read');
    return this.database.db
      .select({
        id: aiJobs.id,
        state: aiJobs.state,
        createdAt: aiJobs.createdAt,
        payload: aiJobs.payload,
      })
      .from(aiJobs)
      .where(and(eq(aiJobs.workspaceId, principal.workspaceId), eq(aiJobs.kind, 'fps')))
      .orderBy(desc(aiJobs.createdAt))
      .limit(50);
  }
}
