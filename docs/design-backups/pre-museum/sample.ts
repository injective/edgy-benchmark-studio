import type {Project} from '../models/project';

export const sampleProject: Project = {
  version: 1,
  benchmark: {
    id: 'cyberpunk-2077', game: 'Cyberpunk 2077', resolution: '1920 × 1080',
    settings: 'Ultra preset · Ray tracing off · Native', notes: 'Illustrative sample — not actual benchmark measurements.', illustrative: true,
    results: [
      {id: 'rtx-4080', name: 'GeForce RTX 4080', vendor: 'NVIDIA', status: 'ok', avgFps: 142.6, low1Fps: 106.3, color: '#bbf76a'},
      {id: 'rx-7900xt', name: 'Radeon RX 7900 XT', vendor: 'AMD', status: 'ok', avgFps: 128.4, low1Fps: 94.2, color: '#f58c79'},
      {id: 'rtx-4070', name: 'GeForce RTX 4070', vendor: 'NVIDIA', status: 'ok', avgFps: 98.2, low1Fps: 72.8, color: '#76cbbb'},
      {id: 'arc-a770', name: 'Intel Arc A770', vendor: 'Intel', status: 'ok', avgFps: 61.7, low1Fps: 43.5, color: '#89aef6'},
    ],
  },
  settings: {fontFamily: 'helvetica', fontScale: 1, fontWeight: 400, layout: 'auto', metrics: 'both', aspectRatio: '16:9', themeId: 'dark', background: 'solid', sort: 'manual', animation: 'grow', durationSeconds: 7, fps: 30, outputSize: '1080', decimals: 1, accent: '#bbf76a', backgroundColor: '#121719'},
};
export const freshSample = (): Project => structuredClone(sampleProject);
export const presets = {
  simple: {label: 'FPS Simple', layout: 'simple', metrics: 'average'},
  detailed: {label: 'FPS Detailed', layout: 'detailed', metrics: 'both'},
  ranking: {label: 'FPS Ranking', layout: 'ranking', metrics: 'both', sort: 'avgDescending'},
  overlay: {label: 'Transparent Overlay', layout: 'auto', themeId: 'overlay', background: 'transparent'},
} satisfies Record<string, {label: string} & Partial<Project['settings']>>;
