// @vitest-environment jsdom
import {describe, expect, it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {BenchmarkChart} from './BenchmarkChart';
import {freshSample} from '../../data/sample';
import {parseProject} from '../../models/project';
import {chartBarStart} from '../../utils/chartLabels';
import {compositionFrames} from '../../utils/chart';

function svgFor(count: number, ratio: '16:9' | '9:16', both = true) {
  const project = freshSample(); project.settings.aspectRatio = ratio; project.settings.metrics = both ? 'both' : 'average';
  project.benchmark.results = Array.from({length: count}, (_, index) => ({...project.benchmark.results[index % 4], id: `gpu-${index}`, name: `Board partner GPU ${index} with a very long name`}));
  const wrapper = document.createElement('div'); wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
  return {svg: wrapper.querySelector('svg')!, project};
}
describe('shared SVG chart', () => {
  it('renders three custom metrics per model with editable legends in both orientations', () => {
    const project = freshSample();
    project.benchmark.testMode = 'synthetic';
    project.benchmark.results = project.benchmark.results.slice(0, 2);
    project.benchmark.syntheticMetrics.forEach((metric, index) => metric.label = ['Graphics score', 'CPU score', 'Total score'][index]);
    project.benchmark.results.forEach((row, index) => {
      row.avgFps = null;
      row.syntheticValues = {'test-1': 1000 * (index + 1), 'test-2': 2000 * (index + 1), 'test-3': 3000 * (index + 1)};
    });
    project.settings.showFpsComparison = true;
    const restored = parseProject(JSON.parse(JSON.stringify(project)));
    for (const aspectRatio of ['16:9', '9:16'] as const) {
      restored.settings.aspectRatio = aspectRatio;
      const wrapper = document.createElement('div');
      wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={restored}/>);
      expect(wrapper.querySelectorAll('rect.metric-bar')).toHaveLength(6);
      const texts = [...wrapper.querySelectorAll('text')];
      for (const metric of restored.benchmark.syntheticMetrics) {
        expect(texts.find(text => text.textContent === metric.label)?.getAttribute('fill')).toBe('#ffffff');
      }
      expect(texts.some(text => text.textContent === '2000.0 (+100%)')).toBe(true);
      expect(texts.some(text => text.textContent === 'Average FPS')).toBe(false);
      restored.settings.showLegend = false;
      const hidden = renderToStaticMarkup(<BenchmarkChart project={restored}/>);
      expect(hidden).not.toContain('>Graphics score</text>');
      restored.settings.showLegend = true;
    }
    restored.benchmark.results[0].status = 'notTested';
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={restored}/>);
    expect(wrapper.querySelectorAll('rect.metric-bar')).toHaveLength(3);
  });
  it('hides the metric legend without hiding source notes or FPS values', () => {
    const project = freshSample();
    project.settings.showLegend = false;
    project.benchmark.notes = 'Source note';
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    const text = [...wrapper.querySelectorAll('text')].map(item => item.textContent);
    expect(text).not.toContain('Average FPS');
    expect(text).not.toContain('1% Low FPS');
    expect(text).toContain('Source note');
    expect(text).toContain('142.6');
  });
  it('defaults the metric heading for old projects and renders edits including empty text', () => {
    const old = JSON.parse(JSON.stringify(freshSample()));
    delete old.benchmark.metricHeading;
    const project = parseProject(old);
    expect(project.benchmark.metricHeading).toBe('FRAMES PER SECOND · HIGHER IS BETTER');
    for (const chartStyle of ['museum', 'classic'] as const) for (const heading of ['FRAME RATE · FPS', '']) {
      project.settings.chartStyle = chartStyle;
      project.benchmark.metricHeading = heading;
      const wrapper = document.createElement('div');
      wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
      expect(wrapper.querySelector('text[y="334"][text-anchor="end"]')?.textContent).toBe(heading);
    }
  });
  it('allows empty test details and only separates populated fields', () => {
    for (const [resolution, settings, expected] of [
      ['', '', ''], ['1920 × 1080', '', '1920 × 1080'],
      ['', 'Ultra preset', 'Ultra preset'], ['1920 × 1080', 'Ultra preset', '1920 × 1080 / Ultra preset'],
      ['   ', '  Ultra preset  ', 'Ultra preset'],
    ]) {
      const project = freshSample();
      Object.assign(project.benchmark, {resolution, settings});
      expect(() => parseProject(project)).not.toThrow();
      for (const chartStyle of ['museum', 'classic'] as const) {
        project.settings.chartStyle = chartStyle;
        const wrapper = document.createElement('div');
        wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
        expect(wrapper.querySelector('text[y="245"]')?.textContent).toBe(expected);
      }
    }
  });
  it('keeps complete header text instead of truncating at a fixed character count', () => {
    const project = freshSample();
    project.benchmark.game = 'The Witcher 3: Wild Hunt Remastered (2022)';
    for (const ratio of ['16:9', '9:16'] as const) {
      project.settings.aspectRatio = ratio;
      const wrapper = document.createElement('div');
      wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
      const title = [...wrapper.querySelectorAll('text')].find(text => text.textContent === project.benchmark.game);
      expect(title).toBeTruthy();
      expect(title!.textContent).not.toContain('…');
      expect(title!.hasAttribute('textLength')).toBe(false);
      expect(title!.hasAttribute('lengthAdjust')).toBe(false);
    }
  });
  it('holds the initial frame for the added pause before animating', () => {
    const project = freshSample();
    project.settings.startPauseSeconds = 2;
    project.settings.animation = 'grow';
    for (const fps of [30, 60] as const) {
      project.settings.fps = fps;
      expect(compositionFrames(project.settings)).toBe((2 + 7) * fps);
      const widths = (frame: number) => {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project} frame={frame}/>);
        return [...wrapper.querySelectorAll('rect.metric-bar')].map(bar => Number(bar.getAttribute('width')));
      };
      expect(widths(0).every(width => width === 0)).toBe(true);
      expect(widths(2 * fps - 1).every(width => width === 0)).toBe(true);
      expect(widths(3 * fps).some(width => width > 0)).toBe(true);
      project.settings.startPauseSeconds = 0;
      const noPause = widths(fps);
      project.settings.startPauseSeconds = 2;
      expect(widths(3 * fps)).toEqual(noPause);
    }
  });
  it('reserves space for the longest name while retaining a shared bar origin', () => {
    const project = freshSample();
    project.benchmark.results.forEach(row => row.name = 'RTX 5080');
    expect(chartBarStart(project)).toBe(560);
    project.benchmark.results[0].name = 'AMD Radeon RX 7900 XTX Limited Edition';
    expect(chartBarStart(project)).toBeGreaterThan(560);
    project.benchmark.results[0].name = 'W'.repeat(160);
    expect(chartBarStart(project)).toBe(900);
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    expect(new Set([...wrapper.querySelectorAll('rect.metric-bar')].map(bar => bar.getAttribute('x')))).toEqual(new Set(['900']));
    expect(wrapper.querySelector('text[textLength]')?.getAttribute('textLength')).toBe('788');
    project.settings.aspectRatio = '9:16';
    expect(chartBarStart(project)).toBe(92);
  });
  it('compares each metric to its minimum, handles ties, zero and missing results', () => {
    const project = freshSample();
    project.benchmark.results = project.benchmark.results.slice(0, 3);
    Object.assign(project.benchmark.results[0], {avgFps: 60, low1Fps: 20});
    Object.assign(project.benchmark.results[1], {avgFps: 90, low1Fps: 40});
    Object.assign(project.benchmark.results[2], {avgFps: 1, low1Fps: 1, status: 'notTested'});
    project.settings.showFpsComparison = true;
    const text = () => {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
      return [...wrapper.querySelectorAll('text')].map(item => item.textContent);
    };
    expect(text()).toEqual(expect.arrayContaining(['60.0', '90.0 (+50%)', '40.0 (+100%)']));
    project.benchmark.results[1].avgFps = 60;
    expect(text().filter(item => item === '60.0')).toHaveLength(2);
    project.benchmark.results[0].avgFps = 0;
    expect(text()).toContain('60.0');
    expect(text()).not.toContain('60.0 (100%)');
    project.benchmark.results[1].low1Fps = null;
    expect(text()).toContain('N/A');
    project.settings.showFpsComparison = false;
    expect(text().some(item => item?.includes('%'))).toBe(true); // The metric legend contains 1% Low.
    expect(text().some(item => item?.includes('(+'))).toBe(false);
  });
  it('uses separate element faces, keeps the legend white and omits the GPU count', () => {
    const project = freshSample();
    project.settings.elementFonts = {title: 'helvetica-light', headings: 'neue-bold', gpuNames: 'georgia', legend: 'neue-thin'};
    const restored = parseProject(JSON.parse(JSON.stringify(project)));
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={restored}/>);
    const texts = [...wrapper.querySelectorAll('text')];
    const find = (value: string) => texts.find(text => text.textContent === value)!;
    expect(find(project.benchmark.game).style.fontWeight).toBe('300');
    expect(find('GRAPHICS CARD').style.fontFamily).toBe(find('FRAMES PER SECOND · HIGHER IS BETTER').style.fontFamily);
    for (const row of project.benchmark.results) expect(find(row.name).style.fontFamily).toContain('Georgia');
    for (const label of ['Average FPS', '1% Low FPS']) {
      expect(find(label).getAttribute('fill')).toBe('#ffffff');
      expect(find(label).style.fontWeight).toBe('200');
    }
    expect(texts.some(text => text.textContent?.includes('GPUs ·'))).toBe(false);
    expect(wrapper.querySelector('style')?.textContent).toContain('Chart-neue-thin');
  });
  it('embeds the selected Helvetica face and applies its weight to the title', () => {
    const project = freshSample();
    project.settings.fontFamily = 'helvetica-light';
    project.settings.fontWeight = 300;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    const svg = wrapper.querySelector('svg')!;
    expect(svg.style.fontWeight).toBe('300');
    expect(svg.querySelector('style')?.textContent).toContain('data:font/otf;base64,');
    const title = [...svg.querySelectorAll('text')].find(text => text.textContent === project.benchmark.game)!;
    expect(title.getAttribute('font-weight')).toBe('inherit');
    expect(parseProject(JSON.parse(JSON.stringify(project))).settings.fontFamily).toBe('helvetica-light');
  });
  it('uses editable source notes even for illustrative projects and hides empty notes', () => {
    const project = freshSample();
    project.benchmark.illustrative = true;
    project.benchmark.notes = 'My source: 1';
    const markup = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    expect(markup).toContain('My source: 1');
    expect(markup).not.toContain('ILLUSTRATIVE SAMPLE');
    project.benchmark.notes = '   ';
    const empty = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    expect(empty).not.toContain('ILLUSTRATIVE SAMPLE');
    expect(empty).not.toContain('y="1014"');
  });
  it('opens older projects with default typography and preserves chosen fonts on round trip', () => {
    const old = JSON.parse(JSON.stringify(freshSample()));
    delete old.settings.fontFamily; delete old.settings.fontScale; delete old.settings.fontWeight;
    const project = parseProject(old);
    expect(project.settings).toMatchObject({fontFamily: 'helvetica', fontScale: 1, fontWeight: 400});
    Object.assign(project.settings, {fontFamily: 'georgia', fontScale: 1.2, fontWeight: 700});
    const restored = parseProject(JSON.parse(JSON.stringify(project)));
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={restored}/>);
    const svg = wrapper.querySelector('svg')!;
    expect(svg.style.fontFamily).toContain('Georgia');
    expect(svg.style.fontWeight).toBe('700');
    const title = [...svg.querySelectorAll('text')].find(text => text.textContent === project.benchmark.game)!;
    expect(Number(title.getAttribute('font-size'))).toBeCloseTo(76 * 1.2);
  });
  for (const count of [1, 2, 4, 10, 12]) for (const ratio of ['16:9', '9:16'] as const) {
    it(`keeps ${count} GPUs, both metrics, within ${ratio} canvas`, () => {
      const {svg} = svgFor(count, ratio);
      const [,, width, height] = svg.getAttribute('viewBox')!.split(' ').map(Number);
      expect(svg.querySelectorAll('title')).toHaveLength(count);
      for (const rect of svg.querySelectorAll('rect')) {
        const x = Number(rect.getAttribute('x') ?? 0), y = Number(rect.getAttribute('y') ?? 0);
        expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0);
        expect(x + Number(rect.getAttribute('width'))).toBeLessThanOrEqual(width);
        expect(y + Number(rect.getAttribute('height'))).toBeLessThanOrEqual(height);
      }
      for (const text of svg.querySelectorAll('text')) {expect(Number(text.getAttribute('y'))).toBeLessThan(height);}
    });
  }
  it('shows N/A and failure labels without numeric bars for failed rows', () => {
    const {project} = svgFor(2, '16:9'); project.benchmark.results[0].low1Fps = null;
    project.benchmark.results[1].status = 'failedToLaunch';
    const markup = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    expect(markup).toContain('N/A'); expect(markup).toContain('Failed to launch');
    expect(markup).not.toContain('128.4');
  });
  it('renders equal measurements as equal bar widths', () => {
    const {project} = svgFor(2, '16:9', false); project.benchmark.results.forEach(row => row.avgFps = 50);
    const wrapper = document.createElement('div'); wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    const bars = wrapper.querySelectorAll('rect.metric-bar');
    expect(bars).toHaveLength(2); expect(bars[0].getAttribute('width')).toBe(bars[1].getAttribute('width'));
  });
  it('does not render an opaque background in overlay mode', () => {
    const {project} = svgFor(2, '9:16'); project.settings.background = 'transparent';
    const wrapper = document.createElement('div'); wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    expect(wrapper.querySelector('rect[width="1080"][height="1920"]')).toBeNull();
  });
});
