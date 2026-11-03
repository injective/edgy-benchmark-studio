import { z } from 'zod';
import type { SavedTest } from './library.js';

export const conclusionGroupInputSchema = z.object({
  videoProjectId: z.uuid(),
  name: z.string().trim().min(1).max(160),
  rowsPerSlide: z.number().int().min(1).max(8),
  showComparison: z.boolean().default(false),
  items: z
    .array(z.object({ savedTestId: z.uuid(), metricKey: z.string().min(1).max(80) }))
    .min(1)
    .max(100)
    .refine(
      (items) => new Set(items.map((item) => item.savedTestId)).size === items.length,
      'Select each test version only once.',
    ),
});

export type ConclusionGroupInput = z.infer<typeof conclusionGroupInputSchema>;

export interface ConclusionGroupSummary {
  id: string;
  videoProjectId: string;
  name: string;
  rowsPerSlide: number;
  showComparison: boolean;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConclusionGroup extends ConclusionGroupSummary {
  items: Array<{ savedTestId: string; metricKey: string; test: SavedTest }>;
}
