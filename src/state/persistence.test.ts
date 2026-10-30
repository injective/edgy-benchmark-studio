// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {freshSample} from '../data/sample';
import {loadProject, saveProject} from './persistence';

afterEach(() => {vi.restoreAllMocks(); localStorage.clear();});
describe('local persistence', () => {
  it('restores all settings and exact source measurements', () => {
    const project = freshSample(); project.settings.aspectRatio = '9:16'; project.benchmark.results[0].avgFps = 23.123456;
    saveProject(project); expect(loadProject().project).toEqual(project);
  });
  it('does not overwrite corrupt storage when falling back to sample', () => {
    localStorage.setItem('gpu-benchmark-studio:v1', '{broken');
    const restored = loadProject(); expect(restored.message).toContain('could not be loaded');
    expect(localStorage.getItem('gpu-benchmark-studio:v1')).toBe('{broken');
  });
  it('does not persist invalid edits over a valid project', () => {
    const project = freshSample(); saveProject(project); project.benchmark.results[0].avgFps = -2;
    expect(() => saveProject(project)).toThrow(); expect(loadProject().project.benchmark.results[0].avgFps).toBe(142.6);
  });
  it('reports blocked storage to the caller', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {throw new Error('Storage blocked');});
    expect(() => saveProject(freshSample())).toThrow('Storage blocked');
  });
});
