import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ConclusionChart } from '../components/chart/ConclusionChart';
import { freshSample } from '../data/sample';
import type { ConclusionGroup } from '../models/conclusions';
import {
  ALL_METRICS,
  comparisonSuffix,
  conclusionSlides,
  conclusionPageHeights,
  summaryDevices,
  summaryValue,
} from './conclusions';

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
  it('keeps game titles at one size without stretching and wraps long names', () => {
    const group = groupWithTests(6);
    group.rowsPerSlide = 6;
    group.items[0].test.snapshot.benchmark.game = 'Mafia: The Old Country (2025)';
    group.items[1].test.snapshot.benchmark.game = 'The Witcher 3: Wild Hunt Remastered (2026)';
    group.items[2].test.snapshot.benchmark.game = 'CS 2 (2023)';
    const svg = renderToStaticMarkup(createElement(ConclusionChart, { group, page: 0 }));
    const titles = [
      ...svg.matchAll(/<text class="conclusion-test-title"[^>]*>[\s\S]*?<\/text>/g),
    ].map((match) => match[0]);
    expect(titles).toHaveLength(6);
    expect(
      titles.every(
        (title) =>
          title.includes('font-size="26"') &&
          !title.includes('textLength=') &&
          !title.includes('lengthAdjust='),
      ),
    ).toBe(true);
    expect(titles[0]).toContain('Mafia: The Old Country (2025)');
    expect(titles[1].match(/<tspan/g)).toHaveLength(2);
    expect(titles[1]).not.toContain('…');
    // Even five triple-metric programs cannot squeeze the remaining game's title area.
    group.items.slice(1).forEach((item) => {
      item.metricKey = ALL_METRICS;
      item.test.snapshot.benchmark.testMode = 'synthetic';
    });
    expect(conclusionPageHeights(group.items, 2).every((height) => height >= 108)).toBe(true);
    expect(conclusionSlides(group).pages.map((page) => page.length)).toEqual([6]);
  });
  it('groups all metrics under each device in one program block with independent baselines', () => {
    const group = groupWithTests(1);
    group.rowsPerSlide = 3;
    group.items[0].metricKey = ALL_METRICS;
    const benchmark = group.items[0].test.snapshot.benchmark;
    benchmark.testMode = 'synthetic';
    benchmark.syntheticMetrics = [
      { id: 'single', label: 'Single Precision Score', color: '#fecd8c' },
      { id: 'half', label: 'Half Precision Score', color: '#b9c089' },
      { id: 'quantized', label: 'Quantized Score', color: '#89aef5' },
    ];
    benchmark.results[0].syntheticValues = { single: 6961, half: 7421, quantized: 4770 };
    benchmark.results[1].syntheticValues = { single: 6811, half: 7011, quantized: 4661 };
    const { pages } = conclusionSlides(group);
    expect(pages[0].map((row) => row.metricKey)).toEqual([ALL_METRICS]);
    const svg = renderToStaticMarkup(createElement(ConclusionChart, { group, page: 0 }));
    for (const text of [
      'Single Precision Score',
      'Half Precision Score',
      'Quantized Score',
      '6961',
      '7421',
      '4770',
      '+2.2%',
      '+5.8%',
      '+2.3%',
    ])
      expect(svg).toContain(text);
    group.rowsPerSlide = 2;
    expect(conclusionSlides(group).pages.map((page) => page.length)).toEqual([1]);
    expect((svg.match(/Single Precision Score/g) ?? []).length).toBe(2);
    // Device 1's three values must precede device 2's three values.
    expect(svg.indexOf('6961')).toBeLessThan(svg.indexOf('7421'));
    expect(svg.indexOf('7421')).toBeLessThan(svg.indexOf('4770'));
    expect(svg.indexOf('4770')).toBeLessThan(svg.indexOf('6811'));
    // The program title is written once rather than repeating for each metric.
    expect((svg.match(/>Cyberpunk 2077</g) ?? []).length).toBe(1);
    expect(group.items).toHaveLength(1);
  });
  it('fits six tests including a triple-metric program without splitting it', () => {
    const group = groupWithTests(6);
    group.rowsPerSlide = 6;
    group.items[2].metricKey = ALL_METRICS;
    const benchmark = group.items[2].test.snapshot.benchmark;
    benchmark.testMode = 'synthetic';
    // The default synthetic configuration contains three metrics.
    const pages = conclusionSlides(group).pages;
    expect(pages.map((page) => page.length)).toEqual([6]);
    expect(pages.flat()).toHaveLength(6);
    expect(
      pages.flat().filter((item) => item.savedTestId === group.items[2].savedTestId),
    ).toHaveLength(1);
  });
  it('fits six triple-metric programs and keeps every bar within the slide', () => {
    const group = groupWithTests(7);
    group.rowsPerSlide = 6;
    for (const item of group.items) {
      item.metricKey = ALL_METRICS;
      item.test.snapshot.benchmark.testMode = 'synthetic';
      item.test.snapshot.benchmark.results.forEach((row) => {
        row.syntheticValues = { 'test-1': 6961, 'test-2': 7421, 'test-3': 4770 };
      });
    }
    expect(conclusionSlides(group).pages.map((page) => page.length)).toEqual([6, 1]);
    const svg = renderToStaticMarkup(createElement(ConclusionChart, { group, page: 0 }));
    const bars = [...svg.matchAll(/<rect[^>]*y="([\d.]+)"[^>]*height="([\d.]+)"[^>]*fill=/g)]
      .map((match) => ({ y: Number(match[1]), height: Number(match[2]) }))
      .filter((bar) => bar.y >= 208);
    expect(bars).toHaveLength(36);
    expect(bars.every((bar) => bar.height >= 14 && bar.y + bar.height < 1008)).toBe(true);
  });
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
