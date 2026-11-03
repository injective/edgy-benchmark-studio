import {z} from 'zod';

const fps = z.number().finite().nonnegative('FPS must be zero or greater.').nullable();
export const resultSchema = z.object({
  id: z.string().trim().min(1), name: z.string().trim().min(1, 'Enter a GPU name.').max(160),
  vendor: z.enum(['AMD', 'NVIDIA', 'Intel', 'Other']).optional(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a six-digit hex color.').optional(),
  status: z.enum(['ok', 'failedToLaunch', 'notTested', 'unsupported']),
  avgFps: fps, low1Fps: fps.optional(), notes: z.string().max(500).optional(),
}).superRefine((row, ctx) => {
  if (row.status === 'ok' && row.avgFps === null) ctx.addIssue({code: 'custom', path: ['avgFps'], message: 'Average FPS is required for a tested GPU.'});
});
export const benchmarkSchema = z.object({
  id: z.string().min(1), game: z.string().trim().min(1, 'Enter a game title.').max(160),
  resolution: z.string().trim().min(1).max(80), settings: z.string().trim().min(1).max(200),
  notes: z.string().max(500).optional(), illustrative: z.boolean().default(false),
  results: z.array(resultSchema).min(1).max(12),
}).superRefine((benchmark, ctx) => {
  const seen = new Set<string>();
  benchmark.results.forEach((row, index) => {
    if (seen.has(row.id)) ctx.addIssue({code: 'custom', path: ['results', index, 'id'], message: 'Duplicate GPU ID.'});
    seen.add(row.id);
  });
});
export const settingsSchema = z.object({
  fontFamily: z.enum(['helvetica', 'arial', 'verdana', 'georgia', 'times', 'courier']).default('helvetica'),
  fontScale: z.number().min(0.75).max(1.2).default(1),
  fontWeight: z.union([z.literal(400), z.literal(700)]).default(400),
  layout: z.enum(['auto', 'simple', 'detailed', 'ranking']),
  metrics: z.enum(['average', 'both']), aspectRatio: z.enum(['16:9', '9:16']),
  themeId: z.enum(['dark', 'overlay']), background: z.enum(['transparent', 'solid', 'gradient']),
  sort: z.enum(['manual', 'avgAscending', 'avgDescending']),
  animation: z.enum(['none', 'grow', 'slide', 'fade']), durationSeconds: z.number().min(3).max(15),
  fps: z.union([z.literal(30), z.literal(60)]),
  outputSize: z.enum(['1080', '1440', '2160']), decimals: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i), backgroundColor: z.string().regex(/^#[0-9a-f]{6}$/i),
});
export const projectSchema = z.object({version: z.literal(1), benchmark: benchmarkSchema, settings: settingsSchema});
export type GPUResult = z.infer<typeof resultSchema>;
export type Benchmark = z.infer<typeof benchmarkSchema>;
export type ChartSettings = z.infer<typeof settingsSchema>;
export type Project = z.infer<typeof projectSchema>;

export function parseProject(value: unknown): Project { return projectSchema.parse(value); }
export function validationIssues(project: Project) {
  const parsed = projectSchema.safeParse(project);
  return parsed.success ? [] : parsed.error.issues.map(issue => ({path: issue.path.join('.'), message: issue.message}));
}
export function warnings(project: Project): string[] {
  const items: string[] = [];
  for (const row of project.benchmark.results) {
    if (row.status !== 'ok') continue;
    if (row.avgFps !== null && row.low1Fps != null && row.low1Fps > row.avgFps) items.push(`${row.name}: 1% Low exceeds Average FPS. Check the source measurements.`);
    if ((row.avgFps ?? 0) > 1000 || (row.low1Fps ?? 0) > 1000) items.push(`${row.name}: unusually high FPS. Check the source measurements.`);
  }
  if (project.benchmark.results.length > 8 && project.settings.metrics === 'both') items.push('Dense comparison: consider separate Average and 1% Low charts for phone viewing.');
  return items;
}
