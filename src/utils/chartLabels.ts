import type {Project} from '../models/project';

// Deterministic sizing shared by browser preview, PNG and video rendering.
export function estimatedNameWidth(name: string, fontSize: number) {
  return [...name].reduce((width, char) => width + (/\s/.test(char) ? 0.35 : /[ilI1.,'|]/.test(char) ? 0.38 : /[MW@ЖШЩЮ]/.test(char) ? 1 : 0.72) * fontSize, 0);
}
export function chartBarStart(project: Project): number {
  if (project.settings.aspectRatio === '9:16') return 92;
  const size = (project.benchmark.results.length > 7 ? 23 : 29) * project.settings.fontScale;
  const ranking = project.settings.layout === 'ranking' || (project.settings.layout === 'auto' && project.benchmark.results.length > 4);
  const longest = Math.max(0, ...project.benchmark.results.map(row => estimatedNameWidth(`${ranking ? '00  ' : ''}${row.name || 'Unnamed GPU'}`, size)));
  return Math.max(560, Math.min(900, Math.ceil(72 + longest + 40)));
}
