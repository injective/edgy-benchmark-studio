import type {ChartSettings, GPUResult, Project} from '../models/project';

export const statusLabels: Record<GPUResult['status'], string> = {ok: 'Tested', failedToLaunch: 'Failed to launch', notTested: 'Not tested', unsupported: 'Unsupported'};
export const isMeasured = (row: GPUResult) => row.status === 'ok' && row.avgFps !== null && Number.isFinite(row.avgFps) && row.avgFps >= 0;
export function sortedResults(rows: GPUResult[], sort: ChartSettings['sort']) {
  if (sort === 'manual') return [...rows];
  return [...rows].sort((a, b) => {
    if (!isMeasured(a)) return isMeasured(b) ? 1 : 0;
    if (!isMeasured(b)) return -1;
    return ((a.avgFps ?? 0) - (b.avgFps ?? 0)) * (sort === 'avgDescending' ? -1 : 1);
  });
}
export function scaleMaximum(rows: GPUResult[], both: boolean) {
  const maximum = Math.max(1, ...rows.filter(isMeasured).flatMap(row => [row.avgFps ?? 0, both && Number.isFinite(row.low1Fps) ? row.low1Fps ?? 0 : 0]));
  const step = 10 ** Math.floor(Math.log10(maximum));
  const rounded = Math.ceil(maximum / step / 0.25) * 0.25 * step;
  return Number.isFinite(rounded) ? rounded : maximum;
}
export function outputDimensions(settings: ChartSettings) {
  const height = Number(settings.outputSize);
  const width = height * 16 / 9;
  return settings.aspectRatio === '16:9' ? {width, height} : {width: height, height: width};
}
export function resolvedLayout(project: Project) {
  const {layout, metrics} = project.settings;
  return layout !== 'auto' ? layout : project.benchmark.results.length > 4 ? 'ranking' : metrics === 'both' ? 'detailed' : 'simple';
}
export function animationProgress(frame: number, fps: number, duration: number, index: number, count: number, mode: ChartSettings['animation']) {
  if (mode === 'none') return 1;
  const delay = 0.3 + index * Math.min(0.09, 0.5 / count);
  const entrance = Math.min(1.5, duration * 0.45);
  const t = Math.min(1, Math.max(0, (frame / fps - delay) / entrance));
  return 1 - (1 - t) ** 3;
}
export function exportFilename(project: Project, extension: string) {
  const slug = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'benchmark';
  return `${slug(project.benchmark.game).slice(0, 40)}_${project.benchmark.results.map(row => slug(row.name)).join('-vs-').slice(0, 56)}_${slug(project.benchmark.resolution).slice(0, 16)}_${slug(project.benchmark.settings).slice(0, 24)}_${project.settings.metrics === 'both' ? 'avg-1low' : 'avg'}_${project.settings.aspectRatio.replace(':', 'x')}.${extension}`;
}
