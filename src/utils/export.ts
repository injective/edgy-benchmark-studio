import {createElement} from 'react';
import {BenchmarkChart} from '../components/chart/BenchmarkChart';
import {parseProject, type Project} from '../models/project';
import {exportFilename, outputDimensions} from './chart';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportJSON(project: Project) {
  downloadBlob(new Blob([JSON.stringify(parseProject(project), null, 2)], {type: 'application/json'}), exportFilename(project, 'json'));
}
export async function exportPNG(project: Project, transparent: boolean) {
  const {renderToStaticMarkup} = await import('react-dom/server');
  const parsed = parseProject(project);
  const rendered = transparent ? {...parsed, settings: {...parsed.settings, background: 'transparent' as const}} : parsed;
  const {width, height} = outputDimensions(parsed.settings);
  const svg = renderToStaticMarkup(createElement(BenchmarkChart, {project: rendered})).replace('width="100%" height="100%"', `width="${width}" height="${height}"`);
  const url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml;charset=utf-8'}));
  try {
    const image = new Image(); image.src = url; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d'); if (!context) throw new Error('Canvas is unavailable in this browser.');
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('PNG encoding failed.')), 'image/png'));
    downloadBlob(blob, exportFilename(parsed, 'png'));
  } finally { URL.revokeObjectURL(url); }
}
