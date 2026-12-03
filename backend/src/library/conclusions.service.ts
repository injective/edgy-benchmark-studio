import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { conclusionGroupInputSchema } from '../../../src/models/conclusions.js';
import { conclusionMetricOptions, summaryDevices } from '../../../src/utils/conclusions.js';
import { DatabaseService } from '../database/database.service.js';
import {
  conclusionGroupItems,
  conclusionGroups,
  savedTests,
  videoProjects,
} from '../database/schema.js';

function uuid(value: string): string {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new BadRequestException('Invalid ID.');
  return parsed.data;
}

@Injectable()
export class ConclusionsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async list(videoProjectId: string) {
    return this.database.db
      .select()
      .from(conclusionGroups)
      .where(eq(conclusionGroups.videoProjectId, uuid(videoProjectId)))
      .orderBy(desc(conclusionGroups.updatedAt));
  }

  async get(id: string) {
    return this.database.db.transaction(async (transaction) => {
      await transaction.execute(sql`set transaction isolation level repeatable read`);
      const [group] = await transaction
        .select()
        .from(conclusionGroups)
        .where(eq(conclusionGroups.id, uuid(id)));
      if (!group) throw new NotFoundException('Conclusion group not found.');
      const items = await transaction
        .select({
          savedTestId: conclusionGroupItems.savedTestId,
          metricKey: conclusionGroupItems.metricKey,
          test: savedTests,
        })
        .from(conclusionGroupItems)
        .innerJoin(savedTests, eq(savedTests.id, conclusionGroupItems.savedTestId))
        .where(eq(conclusionGroupItems.groupId, id))
        .orderBy(asc(conclusionGroupItems.position));
      return { ...group, items };
    });
  }

  async save(input: unknown, id?: string, revision?: number) {
    const parsed = conclusionGroupInputSchema.safeParse(input);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join('; '));
    const values = parsed.data;
    if (id) {
      uuid(id);
      if (!Number.isInteger(revision) || Number(revision) < 1)
        throw new BadRequestException('Provide the group revision.');
    }
    return this.database.db.transaction(async (transaction) => {
      const [video] = await transaction
        .select({ id: videoProjects.id })
        .from(videoProjects)
        .where(eq(videoProjects.id, values.videoProjectId));
      if (!video) throw new NotFoundException('Video project not found.');

      const tests = await transaction
        .select()
        .from(savedTests)
        .where(
          and(
            eq(savedTests.videoProjectId, values.videoProjectId),
            inArray(
              savedTests.id,
              values.items.map((item) => item.savedTestId),
            ),
          ),
        );
      if (tests.length !== values.items.length)
        throw new BadRequestException('All selected tests must belong to this video project.');
      const testById = new Map(tests.map((test) => [test.id, test]));
      const orderedItems = values.items.map((item) => ({
        ...item,
        test: testById.get(item.savedTestId)!,
      }));
      for (const item of orderedItems) {
        if (
          !conclusionMetricOptions(item.test.snapshot.benchmark).some(
            (metric) => metric.key === item.metricKey,
          )
        ) {
          throw new BadRequestException(`The metric is unavailable for ${item.test.name}.`);
        }
      }
      if (summaryDevices(orderedItems.map((item) => item.test.snapshot)).length > 12) {
        throw new BadRequestException('A conclusion group supports at most 12 different models.');
      }

      const groupValues = {
        videoProjectId: values.videoProjectId,
        name: values.name,
        rowsPerSlide: values.rowsPerSlide,
        showComparison: values.showComparison,
      };
      let group;
      if (id) {
        [group] = await transaction
          .update(conclusionGroups)
          .set({
            ...groupValues,
            updatedAt: new Date(),
            revision: sql`${conclusionGroups.revision} + 1`,
          })
          .where(
            and(
              eq(conclusionGroups.id, id),
              eq(conclusionGroups.videoProjectId, values.videoProjectId),
              eq(conclusionGroups.revision, revision!),
            ),
          )
          .returning();
        if (!group)
          throw new ConflictException('This group was changed elsewhere. Reopen it before saving.');
        await transaction.delete(conclusionGroupItems).where(eq(conclusionGroupItems.groupId, id));
      } else {
        [group] = await transaction.insert(conclusionGroups).values(groupValues).returning();
      }
      await transaction
        .insert(conclusionGroupItems)
        .values(values.items.map((item, position) => ({ ...item, groupId: group.id, position })));
      return { id: group.id };
    });
  }
}
