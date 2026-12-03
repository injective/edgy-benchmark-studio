import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { desc, eq, and, sql } from 'drizzle-orm';
import { z } from 'zod';
import { pcPresetInputSchema, pcPresetUpdateSchema } from '../../../src/models/pc-config.js';
import { DatabaseService } from '../database/database.service.js';
import { pcPresets } from '../database/schema.js';

@Injectable()
export class PcPresetsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  private validId(id: string) {
    if (!z.uuid().safeParse(id).success) throw new BadRequestException('Invalid preset ID.');
    return id;
  }

  list() {
    return this.database.db
      .select({
        id: pcPresets.id,
        name: pcPresets.name,
        revision: pcPresets.revision,
        createdAt: pcPresets.createdAt,
        updatedAt: pcPresets.updatedAt,
      })
      .from(pcPresets)
      .orderBy(desc(pcPresets.updatedAt));
  }

  async get(id: string) {
    const [preset] = await this.database.db
      .select()
      .from(pcPresets)
      .where(eq(pcPresets.id, this.validId(id)));
    if (!preset) throw new NotFoundException('PC preset not found.');
    return preset;
  }

  async save(input: unknown, id?: string) {
    const parsed = (id ? pcPresetUpdateSchema : pcPresetInputSchema).safeParse(input);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join('; '));
    const { document } = parsed.data;
    if (!id) {
      const [preset] = await this.database.db
        .insert(pcPresets)
        .values({ name: document.name, document })
        .returning();
      return preset;
    }
    this.validId(id);
    const revision = pcPresetUpdateSchema.parse(input).revision;
    const [preset] = await this.database.db
      .update(pcPresets)
      .set({
        name: document.name,
        document,
        revision: sql`${pcPresets.revision}+1`,
        updatedAt: new Date(),
      })
      .where(and(eq(pcPresets.id, id), eq(pcPresets.revision, revision)))
      .returning();
    if (!preset) {
      await this.get(id);
      throw new ConflictException(
        'This preset was changed elsewhere. Open the latest version or save your edits as a new preset.',
      );
    }
    return preset;
  }
}
