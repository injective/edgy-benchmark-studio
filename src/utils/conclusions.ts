import type { Benchmark, Project } from '../models/project.js';
import type { ConclusionGroup } from '../models/conclusions.js';

export const ALL_METRICS = '__all__';

export function conclusionMetricOptions(benchmark: Benchmark) {
  const metrics = metricOptions(benchmark);
  return metrics.length > 1 ? [...metrics, { key: ALL_METRICS, label: 'All metrics' }] : metrics;
}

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
  const { availableHeight } = conclusionLayout(devices.length);
  const capacity = Math.max(
    1,
    Math.floor(availableHeight / Math.max(118, 52 + devices.length * 28)),
  );
  const rowsPerSlide = Math.min(group.rowsPerSlide, capacity);
  const pages: Array<ConclusionGroup['items']> = [];
  let current: ConclusionGroup['items'] = [];
  let usedHeight = 0;
  // Keep each program and all of its per-device metric bars on the same slide.
  for (const item of group.items) {
    // Pack using readable compact heights; rendering distributes the remaining space.
    const height = conclusionMinimumHeight(item, devices.length);
    if (
      current.length &&
      (current.length >= rowsPerSlide || usedHeight + height > availableHeight)
    ) {
      pages.push(current);
      current = [];
      usedHeight = 0;
    }
    current.push(item);
    usedHeight += height;
  }
  if (current.length) pages.push(current);
  return { devices, pages, rowsPerSlide };
}

export function conclusionLayout(deviceCount: number) {
  const rowStart = 174 + Math.ceil(deviceCount / 3) * 34;
  return { rowStart, availableHeight: 1008 - rowStart };
}

export function conclusionMinimumHeight(
  item: ConclusionGroup['items'][number],
  deviceCount: number,
) {
  return Math.max(108, 12 + deviceCount * (itemMetrics(item).length * 17 + 6));
}

export function conclusionPageHeights(items: ConclusionGroup['items'], deviceCount: number) {
  const minimums = items.map((item) => conclusionMinimumHeight(item, deviceCount));
  const extras = items.map((item, index) =>
    Math.max(0, conclusionBlockHeight(item, deviceCount) - minimums[index]),
  );
  const totalExtra = extras.reduce((sum, extra) => sum + extra, 0);
  const spare = Math.max(
    0,
    conclusionLayout(deviceCount).availableHeight -
      minimums.reduce((sum, height) => sum + height, 0),
  );
  return minimums.map(
    (height, index) =>
      height + spare * (totalExtra ? extras[index] / totalExtra : 1 / items.length),
  );
}

export function itemMetrics(item: ConclusionGroup['items'][number]) {
  const metrics = metricOptions(item.test.snapshot.benchmark);
  return item.metricKey === ALL_METRICS
    ? metrics
    : metrics.filter((metric) => metric.key === item.metricKey);
}

export function conclusionBlockHeight(item: ConclusionGroup['items'][number], deviceCount: number) {
  const count = itemMetrics(item).length;
  return count > 1
    ? Math.max(136, 40 + deviceCount * (30 + count * 27 + 12))
    : Math.max(118, 52 + deviceCount * 28);
}
