import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ConclusionChart } from '../components/chart/ConclusionChart';
import { freshSample } from '../data/sample';
import type { ConclusionGroup } from '../models/conclusions';
import { comparisonSuffix, conclusionSlides, summaryDevices, summaryValue } from './conclusions';

function groupWithTests(count: number): ConclusionGroup {
  const project = freshSample();
  project.benchmark.results = project.benchmark.results.slice(0, 2);
  return {
    id: 'group',
    videoProjectId: 'video',
    name: 'All games',
    rowsPerSlide: 3,
    showComparison: true,
    revision: 1,
    createdAt: '',
    updatedAt: '',
    items: Array.from({ length: count }, (_, index) => ({
      savedTestId: `test-${index}`,
      metricKey: 'avgFps',
      test: {
        id: `test-${index}`,
        videoProjectId: 'video',
        name: `Game ${index}`,
        testMode: 'games',
        benchmarkName: `Game ${index}`,
        resolution: '',
        graphicsSettings: '',
        createdAt: '',
        appVersion: '0.1.0',
        snapshot: structuredClone(project),
      },
    })),
  };
}

describe('conclusion slides', () => {
  it('splits tests into slides without repeating or omitting versions', () => {
    const group = groupWithTests(8);
    const { pages, devices, rowsPerSlide } = conclusionSlides(group);
    expect(pages.map((page) => page.length)).toEqual([3, 3, 2]);
    expect(pages.flat().map((item) => item.savedTestId)).toEqual(
      group.items.map((item) => item.savedTestId),
    );
    expect(devices).toHaveLength(2);
    expect(rowsPerSlide).toBe(3);
  });

  it('limits dense slides and treats zero, missing and failed results correctly', () => {
    const group = groupWithTests(8);
    group.rowsPerSlide = 8;
    group.items[0].test.snapshot.benchmark.results = Array.from({ length: 12 }, (_, index) => ({
      ...group.items[0].test.snapshot.benchmark.results[0],
      id: `gpu-${index}`,
      name: `GPU ${index}`,
      avgFps: index,
    }));
    const devices = summaryDevices([group.items[0].test.snapshot]);
    expect(summaryValue(group.items[0], devices[0])).toBe(0);
    group.items[0].test.snapshot.benchmark.results[0].status = 'notTested';
    expect(summaryValue(group.items[0], devices[0])).toBeNull();
    expect(conclusionSlides(group).rowsPerSlide).toBe(1);
    expect(comparisonSuffix(100, [0, 100])).toBe('');
    expect(comparisonSuffix(100, [100, 150])).toBe('');
    expect(comparisonSuffix(150, [100, 150, null])).toBe(' (+50%)');
  });

  it('reads the selected synthetic metric without substituting FPS and keeps names consistent', () => {
    const group = groupWithTests(1);
    const item = group.items[0];
    item.test.snapshot.benchmark.testMode = 'synthetic';
    item.metricKey = 'test-2';
    item.test.snapshot.benchmark.results[0].syntheticValues = { 'test-2': 1234.5 };
    const devices = summaryDevices([item.test.snapshot]);
    expect(summaryValue(item, devices[0])).toBe(1234.5);
    expect(summaryValue(item, devices[1])).toBeNull();
    const other = structuredClone(item.test.snapshot);
    other.benchmark.results[0].name = ` ${other.benchmark.results[0].name.toUpperCase()} `;
    expect(summaryDevices([item.test.snapshot, other])).toHaveLength(2);
  });

  it('renders only the requested slide with white legend labels, rectangular bars and explicit units', () => {
    const group = groupWithTests(4);
    group.items.forEach((item, index) => {
      item.test.snapshot.benchmark.game = `Unique game ${index}`;
    });
    const svg = renderToStaticMarkup(createElement(ConclusionChart, { group, page: 1 }));
    expect(svg).toContain('Unique game 3');
    expect(svg).not.toContain('Unique game 0');
    expect(svg).toContain('Average FPS');
    expect(svg).toContain('fill="#ffffff"');
    expect(svg).not.toContain('rx=');
    expect(svg).toContain('Bars scaled within each test');
  });
});
