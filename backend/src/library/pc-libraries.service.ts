import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  pcHardwareSchema,
  pcVisualSchema,
  type PcLibraryKind,
} from '../../../src/models/pc-preset-libraries.js';
import { DatabaseService } from '../database/database.service.js';
import { pcPresetLibraries as presets } from '../database/schema.js';

@Injectable()
export class PcLibrariesService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  private kind(value: string): PcLibraryKind {
    if (value !== 'hardware' && value !== 'visual')
      throw new BadRequestException('Invalid PC library.');
    return value;
  }
  private id(value: string) {
    if (!z.uuid().safeParse(value).success) throw new BadRequestException('Invalid preset ID.');
    return value;
  }
  list(kind: string) {
    return this.database.db
      .select({
        id: presets.id,
        name: presets.name,
        kind: presets.kind,
        revision: presets.revision,
        createdAt: presets.createdAt,
        updatedAt: presets.updatedAt,
      })
      .from(presets)
      .where(eq(presets.kind, this.kind(kind)))
      .orderBy(desc(presets.updatedAt));
  }
  async get(kind: string, id: string) {
    const [preset] = await this.database.db
      .select()
      .from(presets)
      .where(and(eq(presets.kind, this.kind(kind)), eq(presets.id, this.id(id))));
    if (!preset) throw new NotFoundException('PC preset not found in this library.');
    return preset;
  }
  async save(kindInput: string, input: unknown, id?: string) {
    const kind = this.kind(kindInput);
    const schema = z.object({
      document: kind === 'hardware' ? pcHardwareSchema.strict() : pcVisualSchema.strict(),
      ...(id ? { revision: z.number().int().min(1) } : {}),
    });
    const parsed = schema.safeParse(input);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join('; '));
    const { document } = parsed.data;
    if (!id) {
      const [preset] = await this.database.db
        .insert(presets)
        .values({ kind, name: document.name, document })
        .returning();
      return preset;
    }
    const revision = z.object({ revision: z.number().int().min(1) }).parse(input).revision;
    const [preset] = await this.database.db
      .update(presets)
      .set({
        name: document.name,
        document,
        revision: sql`${presets.revision}+1`,
        updatedAt: new Date(),
      })
      .where(
        and(eq(presets.kind, kind), eq(presets.id, this.id(id)), eq(presets.revision, revision)),
      )
      .returning();
    if (!preset) {
      await this.get(kind, id);
      throw new ConflictException(
        'This preset was changed elsewhere. Reopen it or save as a new preset.',
      );
    }
    return preset;
  }
}
