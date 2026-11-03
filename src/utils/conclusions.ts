import type { Benchmark, Project } from '../models/project.js';
import type { ConclusionGroup } from '../models/conclusions.js';

export function metricOptions(benchmark: Benchmark): Array<{ key: string; label: string }> {
  return benchmark.testMode === 'synthetic'
    ? benchmark.syntheticMetrics.map((metric) => ({ key: metric.id, label: metric.label }))
    : [
        { key: 'avgFps', label: 'Average FPS' },
        { key: 'low1Fps', label: '1% Low FPS' },
      ];
}

export function deviceKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export interface SummaryDevice {
  key: string;
  name: string;
  color: string;
}

export function summaryDevices(projects: Project[]): SummaryDevice[] {
  const devices = new Map<string, SummaryDevice>();
  const palette = ['#fecd8c', '#b9c089', '#e60f77', '#76cbbb', '#89aef6'];
  for (const project of projects) {
    for (const result of project.benchmark.results) {
      const key = deviceKey(result.name);
      if (!devices.has(key)) {
        devices.set(key, {
          key,
          name: result.name,
          color: result.color ?? palette[devices.size % palette.length],
        });
      }
    }
  }
  return [...devices.values()];
}

export function summaryValue(
  item: ConclusionGroup['items'][number],
  device: SummaryDevice,
): number | null {
  const row = item.test.snapshot.benchmark.results.find(
    (result) => deviceKey(result.name) === device.key,
  );
  if (!row || row.status !== 'ok') return null;
  const value =
    item.test.snapshot.benchmark.testMode === 'synthetic'
      ? row.syntheticValues?.[item.metricKey]
      : item.metricKey === 'avgFps'
        ? row.avgFps
        : row.low1Fps;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function comparisonSuffix(value: number, values: Array<number | null>): string {
  const measured = values.filter(
    (value): value is number => value !== null && Number.isFinite(value),
  );
  const baseline = Math.min(...measured);
  if (baseline <= 0 || value <= baseline) return '';
  const percentage = ((value / baseline - 1) * 100).toFixed(1).replace(/\.0$/, '');
  return ` (+${percentage}%)`;
}

export function conclusionSlides(group: ConclusionGroup) {
  const devices = summaryDevices(group.items.map((item) => item.test.snapshot));
  // Reserve room for the legend and every model; dense groups use fewer rows per slide.
  const legendHeight = Math.ceil(devices.length / 3) * 38;
  const availableHeight = 780 - legendHeight;
  const capacity = Math.max(
    1,
    Math.floor(availableHeight / Math.max(118, 52 + devices.length * 28)),
  );
  const rowsPerSlide = Math.min(group.rowsPerSlide, capacity);
  const pages: Array<ConclusionGroup['items']> = [];
  for (let index = 0; index < group.items.length; index += rowsPerSlide) {
    pages.push(group.items.slice(index, index + rowsPerSlide));
  }
  return { devices, pages, rowsPerSlide };
}
