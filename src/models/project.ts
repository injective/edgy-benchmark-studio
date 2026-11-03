import { z } from 'zod';
import { chartFontIds } from '../utils/fontIds.js';

const fps = z.number().finite().nonnegative('FPS must be zero or greater.').nullable();
export const resultSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1, 'Enter a GPU name.').max(160),
  vendor: z.enum(['AMD', 'NVIDIA', 'Intel', 'Other']).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i, 'Use a six-digit hex color.')
    .optional(),
  status: z.enum(['ok', 'failedToLaunch', 'notTested', 'unsupported']),
  syntheticValues: z.record(z.string(), fps).optional(),
  avgFps: fps,
  low1Fps: fps.optional(),
  notes: z.string().max(500).optional(),
});
export const defaultSyntheticMetrics = [
  { id: 'test-1', label: 'Test 1', color: '#fecd8c' },
  { id: 'test-2', label: 'Test 2', color: '#b9c089' },
  { id: 'test-3', label: 'Test 3', color: '#e60f77' },
];
export const benchmarkSchema = z
  .object({
    testMode: z.enum(['games', 'synthetic']).default('games'),
    syntheticMetrics: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().trim().min(1).max(80),
          color: z.string().regex(/^#[0-9a-f]{6}$/i),
        }),
      )
      .min(1)
      .max(8)
      .default(defaultSyntheticMetrics),
    metricHeading: z.string().trim().max(160).default('FRAMES PER SECOND · HIGHER IS BETTER'),
    id: z.string().min(1),
    game: z.string().trim().min(1, 'Enter a game title.').max(160),
    resolution: z.string().trim().max(80),
    settings: z.string().trim().max(200),
    notes: z.string().max(500).optional(),
    illustrative: z.boolean().default(false),
    results: z.array(resultSchema).min(1).max(12),
  })
  .superRefine((benchmark, ctx) => {
    const seen = new Set<string>();
    benchmark.results.forEach((row, index) => {
      if (seen.has(row.id))
        ctx.addIssue({
          code: 'custom',
          path: ['results', index, 'id'],
          message: 'Duplicate GPU ID.',
        });
      seen.add(row.id);
      if (benchmark.testMode === 'games' && row.status === 'ok' && row.avgFps === null)
        ctx.addIssue({
          code: 'custom',
          path: ['results', index, 'avgFps'],
          message: 'Average FPS is required for a tested GPU.',
        });
    });
    if (
      new Set(benchmark.syntheticMetrics.map((metric) => metric.id)).size !==
      benchmark.syntheticMetrics.length
    )
      ctx.addIssue({ code: 'custom', path: ['syntheticMetrics'], message: 'Duplicate metric ID.' });
  });
export const settingsSchema = z.object({
  showLegend: z.boolean().default(true),
  startPauseSeconds: z.number().min(0).max(10).default(1),
  showFpsComparison: z.boolean().default(false),
  renderDevice: z.enum(['auto', 'gpu', 'cpu']).default('auto'),
  videoFormat: z.enum(['mov', 'mp4']).default('mov'),
  chartStyle: z.enum(['museum', 'classic']).default('museum'),
  elementFonts: z
    .object({
      channel: z.enum(chartFontIds).optional(),
      title: z.enum(chartFontIds).optional(),
      subtitle: z.enum(chartFontIds).optional(),
      headings: z.enum(chartFontIds).optional(),
      gpuNames: z.enum(chartFontIds).optional(),
      legend: z.enum(chartFontIds).optional(),
    })
    .optional(),
  fontFamily: z.enum(chartFontIds).default('helvetica'),
  fontScale: z.number().min(0.75).max(1.2).default(1),
  fontWeight: z
    .union([
      z.literal(100),
      z.literal(200),
      z.literal(300),
      z.literal(400),
      z.literal(500),
      z.literal(600),
      z.literal(700),
      z.literal(800),
      z.literal(900),
    ])
    .default(400),
  layout: z.enum(['auto', 'simple', 'detailed', 'ranking']),
  metrics: z.enum(['average', 'both']),
  aspectRatio: z.enum(['16:9', '9:16']),
  themeId: z.enum(['dark', 'overlay']),
  background: z.enum(['transparent', 'solid', 'gradient']),
  sort: z.enum(['manual', 'avgAscending', 'avgDescending']),
  animation: z.enum(['none', 'grow', 'slide', 'fade']),
  durationSeconds: z.number().min(3).max(15),
  fps: z.union([z.literal(30), z.literal(60)]),
  outputSize: z.enum(['1080', '1440', '2160']),
  decimals: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  backgroundColor: z.string().regex(/^#[0-9a-f]{6}$/i),
});
export const projectSchema = z.object({
  version: z.literal(1),
  benchmark: benchmarkSchema,
  settings: settingsSchema,
});
export type GPUResult = z.infer<typeof resultSchema>;
export type Benchmark = z.infer<typeof benchmarkSchema>;
export type ChartSettings = z.infer<typeof settingsSchema>;
export type Project = z.infer<typeof projectSchema>;

export function parseProject(value: unknown): Project {
  const parsed = projectSchema.parse(value);
  const original = value as { settings?: { chartStyle?: string } };
  if (!original.settings?.chartStyle) {
    if (parsed.settings.backgroundColor === '#121719') parsed.settings.backgroundColor = '#001317';
    if (parsed.settings.accent === '#bbf76a') parsed.settings.accent = '#fecd8c';
    const previous = ['#bbf76a', '#f58c79', '#76cbbb', '#89aef6'];
    const palette = ['#fecd8c', '#b9c089', '#fecd8c', '#b9c089'];
    parsed.benchmark.results.forEach((row) => {
      const index = previous.indexOf(row.color ?? '');
      if (index >= 0) row.color = palette[index];
    });
  }
  return parsed;
}
export function validationIssues(project: Project) {
  const parsed = projectSchema.safeParse(project);
  return parsed.success
    ? []
    : parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}
export function warnings(project: Project): string[] {
  const items: string[] = [];
  if (project.benchmark.testMode === 'synthetic') {
    if (project.benchmark.results.length * project.benchmark.syntheticMetrics.length > 24)
      items.push('Dense chart: fewer models or metrics will improve readability.');
    return items;
  }
  for (const row of project.benchmark.results) {
    if (row.status !== 'ok') continue;
    if (row.avgFps !== null && row.low1Fps != null && row.low1Fps > row.avgFps)
      items.push(`${row.name}: 1% Low exceeds Average FPS. Check the source measurements.`);
    if ((row.avgFps ?? 0) > 1000 || (row.low1Fps ?? 0) > 1000)
      items.push(`${row.name}: unusually high FPS. Check the source measurements.`);
  }
  if (project.benchmark.results.length > 8 && project.settings.metrics === 'both')
    items.push('Dense comparison: consider separate Average and 1% Low charts for phone viewing.');
  return items;
}
