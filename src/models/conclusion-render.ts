import { z } from 'zod';
import { projectSchema } from './project';
import type { ConclusionGroup } from './conclusions';
import { conclusionSlides, conclusionMetricOptions } from '../utils/conclusions';

export const conclusionRenderOptionsSchema = z.object({
  videoFormat: z.enum(['mp4', 'mov']).default('mp4'),
  renderDevice: z.enum(['auto', 'gpu', 'cpu']).default('auto'),
  outputSize: z.enum(['1080', '1440', '2160']).default('1080'),
  fps: z.union([z.literal(30), z.literal(60)]).default(30),
  durationSeconds: z.number().min(3).max(30).default(7),
  startPauseSeconds: z.number().min(0).max(10).default(1),
});

export type ConclusionRenderOptions = z.infer<typeof conclusionRenderOptionsSchema>;
export const defaultConclusionRenderOptions = conclusionRenderOptionsSchema.parse({});

const savedTestSchema = z.object({
  id: z.uuid(),
  videoProjectId: z.uuid(),
  name: z.string().max(160),
  testMode: z.string(),
  benchmarkName: z.string(),
  resolution: z.string(),
  graphicsSettings: z.string(),
  createdAt: z.string(),
  appVersion: z.string(),
  snapshot: projectSchema,
});

const groupSchema = z
  .object({
    id: z.uuid(),
    videoProjectId: z.uuid(),
    name: z.string().trim().min(1).max(160),
    rowsPerSlide: z.number().int().min(1).max(8),
    showComparison: z.boolean(),
    revision: z.number().int().min(1),
    createdAt: z.string(),
    updatedAt: z.string(),
    items: z
      .array(
        z.object({ savedTestId: z.uuid(), metricKey: z.string().max(80), test: savedTestSchema }),
      )
      .min(1)
      .max(100),
  })
  .superRefine((group, context) => {
    const ids = new Set<string>();
    group.items.forEach((item, index) => {
      if (
        ids.has(item.savedTestId) ||
        item.savedTestId !== item.test.id ||
        item.test.videoProjectId !== group.videoProjectId ||
        !conclusionMetricOptions(item.test.snapshot.benchmark).some(
          (metric) => metric.key === item.metricKey,
        )
      ) {
        context.addIssue({
          code: 'custom',
          path: ['items', index],
          message: 'Invalid or duplicate test version / metric.',
        });
      }
      ids.add(item.savedTestId);
    });
    if (conclusionSlides(group).devices.length > 12)
      context.addIssue({ code: 'custom', message: 'A summary supports up to 12 models.' });
  });

export const conclusionRenderRequestSchema = z
  .object({
    group: groupSchema,
    options: conclusionRenderOptionsSchema,
    // null means render every slide in order.
    page: z.number().int().min(0).nullable(),
  })
  .superRefine((request, context) => {
    if (request.page !== null && request.page >= conclusionSlides(request.group).pages.length) {
      context.addIssue({ code: 'custom', path: ['page'], message: 'Slide does not exist.' });
    }
  });

export interface ConclusionCompositionProps extends Record<string, unknown> {
  group: ConclusionGroup;
  options: ConclusionRenderOptions;
  page: number | null;
}

export function conclusionDimensions(options: ConclusionRenderOptions) {
  const height = Number(options.outputSize);
  return { width: (height * 16) / 9, height };
}

export function conclusionSlideFrames(options: ConclusionRenderOptions) {
  return Math.round((options.startPauseSeconds + options.durationSeconds) * options.fps);
}

export function conclusionDurationFrames(props: ConclusionCompositionProps) {
  return (
    conclusionSlideFrames(props.options) *
    (props.page === null ? conclusionSlides(props.group).pages.length : 1)
  );
}

export function conclusionFrameState(props: ConclusionCompositionProps, frame: number) {
  const safeFrame = Math.max(0, Math.min(Math.floor(frame), conclusionDurationFrames(props) - 1));
  const slideFrames = conclusionSlideFrames(props.options);
  return {
    page: props.page ?? Math.floor(safeFrame / slideFrames),
    frame: safeFrame % slideFrames,
  };
}
