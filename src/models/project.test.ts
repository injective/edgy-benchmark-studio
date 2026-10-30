import {describe, expect, it} from 'vitest';
import {freshSample} from '../data/sample';
import {parseProject, validationIssues, warnings} from './project';
import {animationProgress, exportFilename, outputDimensions, scaleMaximum, sortedResults} from '../utils/chart';

describe('measurement validation', () => {
  it.each([-1, NaN, Infinity, -Infinity, '42'])('rejects invalid Average FPS: %s', value => {
    const project = freshSample(); Object.assign(project.benchmark.results[0], {avgFps: value});
    expect(() => parseProject(project)).toThrow();
  });
  it('requires Average FPS only for tested rows', () => {
    const project = freshSample(); project.benchmark.results[0].avgFps = null;
    expect(validationIssues(project)[0].path).toBe('benchmark.results.0.avgFps');
    project.benchmark.results[0].status = 'failedToLaunch';
    expect(() => parseProject(project)).not.toThrow();
  });
  it('allows missing 1% Low and a single GPU while editing', () => {
    const project = freshSample(); project.benchmark.results = [project.benchmark.results[0]];
    delete project.benchmark.results[0].low1Fps; expect(() => parseProject(project)).not.toThrow();
  });
  it('rejects duplicates and empty labels', () => {
    const project = freshSample(); project.benchmark.results[1].id = project.benchmark.results[0].id;
    project.benchmark.game = ' '; project.benchmark.results[0].name = '';
    expect(validationIssues(project).map(issue => issue.path)).toEqual(expect.arrayContaining(['benchmark.results.1.id', 'benchmark.game', 'benchmark.results.0.name']));
  });
  it('warns without altering source precision or implausible inputs', () => {
    const project = freshSample(); project.benchmark.results[0].avgFps = 1001.123456; project.benchmark.results[0].low1Fps = 1002;
    expect(warnings(project)).toHaveLength(2);
    expect(parseProject(project).benchmark.results[0].avgFps).toBe(1001.123456);
  });
  it('round trips the full project', () => {
    const project = freshSample(); expect(parseProject(JSON.parse(JSON.stringify(project)))).toEqual(project);
  });
});
describe('chart math', () => {
  it('bounds export filenames for Windows and removes path characters', () => {
    const project = freshSample(); project.benchmark.game = '../'.repeat(50) + 'GAME'.repeat(30);
    const filename = exportFilename(project, 'mov');
    expect(filename.length).toBeLessThan(170); expect(filename).not.toMatch(/[\\/:]/);
  });
  it('sorts missing and failed results last in both directions without mutation', () => {
    const rows = freshSample().benchmark.results;
    rows[0].status = 'unsupported'; rows[1].avgFps = null;
    expect(sortedResults(rows, 'avgDescending').map(row => row.id)).toEqual(['rtx-4070', 'arc-a770', 'rtx-4080', 'rx-7900xt']);
    expect(sortedResults(rows, 'avgAscending')[0].id).toBe('arc-a770');
    expect(rows[0].id).toBe('rtx-4080');
  });
  it('uses one scale including larger low values, ignoring failed tests', () => {
    const rows = freshSample().benchmark.results; rows[0].status = 'notTested'; rows[0].avgFps = 9000;
    rows[1].low1Fps = 180;
    expect(scaleMaximum(rows, true)).toBeGreaterThanOrEqual(180);
    expect(scaleMaximum(rows, true)).toBeLessThan(9000);
    expect(scaleMaximum(rows, false)).toBeLessThan(180);
  });
  it('gives correct dimensions at all supported output sizes', () => {
    const settings = freshSample().settings;
    expect(outputDimensions(settings)).toEqual({width: 1920, height: 1080});
    settings.aspectRatio = '9:16'; settings.outputSize = '2160';
    expect(outputDimensions(settings)).toEqual({width: 2160, height: 3840});
  });
  it.each(['grow', 'slide', 'fade'] as const)('has deterministic bounded %s animation ending at measured width', mode => {
    for (const count of [1, 2, 4, 10, 12]) {
      expect(animationProgress(0, 30, 3, count - 1, count, mode)).toBe(0);
      expect(animationProgress(89, 30, 3, count - 1, count, mode)).toBe(1);
      const mid = animationProgress(25, 30, 3, count - 1, count, mode);
      expect(mid).toBeGreaterThanOrEqual(0); expect(mid).toBeLessThanOrEqual(1);
      expect(mid).toBe(animationProgress(25, 30, 3, count - 1, count, mode));
    }
  });
});
