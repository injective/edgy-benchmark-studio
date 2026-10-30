// @vitest-environment jsdom
import {describe, expect, it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {BenchmarkChart} from './BenchmarkChart';
import {freshSample} from '../../data/sample';

function svgFor(count: number, ratio: '16:9' | '9:16', both = true) {
  const project = freshSample(); project.settings.aspectRatio = ratio; project.settings.metrics = both ? 'both' : 'average';
  project.benchmark.results = Array.from({length: count}, (_, index) => ({...project.benchmark.results[index % 4], id: `gpu-${index}`, name: `Board partner GPU ${index} with a very long name`}));
  const wrapper = document.createElement('div'); wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
  return {svg: wrapper.querySelector('svg')!, project};
}
describe('shared SVG chart', () => {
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
    const bars = wrapper.querySelectorAll('rect[rx="3"]');
    expect(bars).toHaveLength(2); expect(bars[0].getAttribute('width')).toBe(bars[1].getAttribute('width'));
  });
  it('does not render an opaque background in overlay mode', () => {
    const {project} = svgFor(2, '9:16'); project.settings.background = 'transparent';
    const wrapper = document.createElement('div'); wrapper.innerHTML = renderToStaticMarkup(<BenchmarkChart project={project}/>);
    expect(wrapper.querySelector('rect[width="1080"][height="1920"]')).toBeNull();
  });
});
