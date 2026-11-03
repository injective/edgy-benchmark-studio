import type {GPUResult, Project} from '../models/project';

export function syntheticValue(row: GPUResult, id: string): number | null {
  const value = row.syntheticValues?.[id];
  return row.status === 'ok' && value != null && Number.isFinite(value) && value >= 0 ? value : null;
}
export function syntheticScale(project: Project) {
  const values = project.benchmark.results.flatMap(row => project.benchmark.syntheticMetrics.map(metric => syntheticValue(row, metric.id) ?? 0));
  const max = Math.max(1, ...values);
  const step = 10 ** Math.floor(Math.log10(max));
  return Math.ceil(max / step / 0.25) * 0.25 * step;
}
export function syntheticRows(project: Project) {
  const rows = [...project.benchmark.results];
  const metric = project.benchmark.syntheticMetrics[0].id;
  if (project.settings.sort === 'manual') return rows;
  return rows.sort((a, b) => {
    const av = syntheticValue(a, metric), bv = syntheticValue(b, metric);
    if (av == null) return bv == null ? 0 : 1;
    if (bv == null) return -1;
    return (av - bv) * (project.settings.sort === 'avgDescending' ? -1 : 1);
  });
}
export function syntheticDifference(project: Project, value: number, id: string) {
  if (!project.settings.showFpsComparison) return '';
  const measured = project.benchmark.results.map(row => syntheticValue(row, id)).filter((v): v is number => v != null);
  const baseline = Math.min(...measured);
  const increase = (value / baseline - 1) * 100;
  return baseline > 0 && value > baseline && Number.isFinite(increase) ? ` (+${Number(increase.toFixed(1))}%)` : '';
}
