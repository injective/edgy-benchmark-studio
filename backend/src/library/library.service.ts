import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, ilike, sql } from 'drizzle-orm';
import { z } from 'zod';
import { saveTestInputSchema, videoProjectInputSchema } from '../../../src/models/library.js';
import { DatabaseService } from '../database/database.service.js';
import {
  devices,
  resultMetrics,
  savedTests,
  testResults,
  videoProjects,
  conclusionGroups,
  conclusionGroupItems,
} from '../database/schema.js';

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
    );
  }
  return result.data;
}

export function normalizeDeviceName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

@Injectable()
export class LibraryService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async status() {
    if (!this.database.configured) return { configured: false, ready: false };
    // Also checks that migrations have been applied, without downloading results.
    await this.database.db.select({ id: videoProjects.id }).from(videoProjects).limit(1);
    return { configured: true, ready: true };
  }

  async listVideoProjects() {
    return this.database.db.select().from(videoProjects).orderBy(desc(videoProjects.createdAt));
  }

  async createVideoProject(input: unknown) {
    const values = validate(videoProjectInputSchema, input);
    const [project] = await this.database.db.insert(videoProjects).values(values).returning();
    return project;
  }

  async listTests(videoProjectId: string) {
    validate(z.uuid(), videoProjectId);
    const tests = await this.database.db
      .select({
        id: savedTests.id,
        videoProjectId: savedTests.videoProjectId,
        name: savedTests.name,
        testMode: savedTests.testMode,
        benchmarkName: savedTests.benchmarkName,
        resolution: savedTests.resolution,
        graphicsSettings: savedTests.graphicsSettings,
        createdAt: savedTests.createdAt,
        syntheticMetrics: sql<
          Array<{ id: string; label: string }>
        >`${savedTests.snapshot}->'benchmark'->'syntheticMetrics'`,
      })
      .from(savedTests)
      .where(eq(savedTests.videoProjectId, videoProjectId))
      .orderBy(desc(savedTests.createdAt));
    return tests.map(({ syntheticMetrics, ...test }) => ({
      ...test,
      metricOptions:
        test.testMode === 'synthetic'
          ? syntheticMetrics.map((metric) => ({ key: metric.id, label: metric.label }))
          : [
              { key: 'avgFps', label: 'Average FPS' },
              { key: 'low1Fps', label: '1% Low FPS' },
            ],
    }));
  }

  async getTest(id: string) {
    validate(z.uuid(), id);
    const [test] = await this.database.db.select().from(savedTests).where(eq(savedTests.id, id));
    if (!test) throw new NotFoundException('Saved test not found.');
    return test;
  }

  async saveTest(input: unknown) {
    const { videoProjectId, name, project } = validate(saveTestInputSchema, input);
    const benchmark = project.benchmark;

    // The snapshot and every card/metric are committed together, or all rolled back.
    return this.database.db.transaction(async (transaction) => {
      const [video] = await transaction
        .select({ id: videoProjects.id })
        .from(videoProjects)
        .where(eq(videoProjects.id, videoProjectId));
      if (!video) throw new NotFoundException('Video project not found.');

      const [test] = await transaction
        .insert(savedTests)
        .values({
          videoProjectId,
          name,
          testMode: benchmark.testMode,
          benchmarkName: benchmark.game,
          resolution: benchmark.resolution,
          graphicsSettings: benchmark.settings,
          snapshot: project,
          appVersion: '0.1.0',
        })
        .returning();

      for (const [position, row] of benchmark.results.entries()) {
        const [device] = await transaction
          .insert(devices)
          .values({
            name: row.name,
            normalizedName: normalizeDeviceName(row.name),
          })
          .onConflictDoUpdate({
            target: devices.normalizedName,
            set: { normalizedName: normalizeDeviceName(row.name) },
          })
          .returning();

        const [result] = await transaction
          .insert(testResults)
          .values({
            savedTestId: test.id,
            deviceId: device.id,
            deviceName: row.name,
            vendor: row.vendor,
            status: row.status,
            position,
            notes: row.notes,
          })
          .returning();

        const metrics =
          benchmark.testMode === 'synthetic'
            ? benchmark.syntheticMetrics.map((metric) => ({
                key: metric.id,
                label: metric.label,
                unit: 'score',
                value: row.syntheticValues?.[metric.id] ?? null,
              }))
            : [
                { key: 'avgFps', label: 'Average FPS', unit: 'fps', value: row.avgFps },
                { key: 'low1Fps', label: '1% Low FPS', unit: 'fps', value: row.low1Fps ?? null },
              ];

        await transaction.insert(resultMetrics).values(
          metrics.map((metric) => ({
            ...metric,
            resultId: result.id,
            // Untested/failed rows must never contribute stale measurements to summaries.
            value: row.status === 'ok' ? metric.value : null,
          })),
        );
      }
      return { id: test.id };
    });
  }

  // Flat, independently queryable measurements for the future conclusions slides.
  async listResults(query: { videoProjectId?: string; device?: string; benchmark?: string }) {
    if (query.videoProjectId) validate(z.uuid(), query.videoProjectId);
    const device = query.device ? validate(z.string().max(160), query.device) : undefined;
    const benchmark = query.benchmark ? validate(z.string().max(160), query.benchmark) : undefined;
    return this.database.db
      .select({
        savedTestId: savedTests.id,
        videoProjectId: savedTests.videoProjectId,
        benchmark: savedTests.benchmarkName,
        testMode: savedTests.testMode,
        resolution: savedTests.resolution,
        graphicsSettings: savedTests.graphicsSettings,
        createdAt: savedTests.createdAt,
        resultId: testResults.id,
        deviceId: testResults.deviceId,
        device: testResults.deviceName,
        status: testResults.status,
        metric: resultMetrics.key,
        label: resultMetrics.label,
        unit: resultMetrics.unit,
        value: resultMetrics.value,
      })
      .from(savedTests)
      .innerJoin(testResults, eq(testResults.savedTestId, savedTests.id))
      .innerJoin(resultMetrics, eq(resultMetrics.resultId, testResults.id))
      .where(
        and(
          query.videoProjectId ? eq(savedTests.videoProjectId, query.videoProjectId) : undefined,
          device ? ilike(testResults.deviceName, `%${device}%`) : undefined,
          benchmark ? ilike(savedTests.benchmarkName, `%${benchmark}%`) : undefined,
        ),
      )
      .orderBy(desc(savedTests.createdAt), savedTests.id, testResults.position, resultMetrics.key);
  }

  async exportVideoProject(id: string) {
    validate(z.uuid(), id);
    // A consistent backup, including all versions and their complete editor snapshots.
    return this.database.db.transaction(async (transaction) => {
      await transaction.execute(sql`set transaction isolation level repeatable read`);
      const [videoProject] = await transaction
        .select()
        .from(videoProjects)
        .where(eq(videoProjects.id, id));
      if (!videoProject) throw new NotFoundException('Video project not found.');
      const tests = await transaction
        .select()
        .from(savedTests)
        .where(eq(savedTests.videoProjectId, id));
      const groups = await transaction
        .select()
        .from(conclusionGroups)
        .where(eq(conclusionGroups.videoProjectId, id));
      const groupItems = await transaction
        .select({
          groupId: conclusionGroupItems.groupId,
          savedTestId: conclusionGroupItems.savedTestId,
          metricKey: conclusionGroupItems.metricKey,
          position: conclusionGroupItems.position,
        })
        .from(conclusionGroupItems)
        .innerJoin(conclusionGroups, eq(conclusionGroupItems.groupId, conclusionGroups.id))
        .where(eq(conclusionGroups.videoProjectId, id));
      return {
        formatVersion: 2,
        exportedAt: new Date().toISOString(),
        videoProject,
        tests,
        groups,
        groupItems,
      };
    });
  }
}
