import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {parseProject, type Project} from '../src/models/project';
import {exportFilename} from '../src/utils/chart';

const root = path.resolve(import.meta.dirname, '..');
export async function renderProject(input: Project, format: 'png' | 'mov' | 'mp4', onProgress: (progress: number) => void = () => {}) {
  const project = parseProject(input);
  const directory = path.join(root, 'exports');
  await mkdir(directory, {recursive: true});
  await ensureBrowser({browserExecutable: process.env.REMOTION_BROWSER_EXECUTABLE});
  // The server outlives editor changes. Build the current composition for each job.
  const serveUrl = await bundle({entryPoint: path.join(root, 'remotion/index.ts')});
  const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE;
  if (format === 'mp4' && project.settings.background === 'transparent') throw new Error('MP4 does not support transparency. Choose a solid background or MOV.');
  const chromiumOptions = {gl: project.settings.renderDevice === 'cpu' ? 'swangle' as const : 'angle' as const};
  const hardwareAcceleration = project.settings.renderDevice === 'cpu' ? 'disable' as const : project.settings.renderDevice === 'gpu' ? 'required' as const : 'if-possible' as const;
  const inputProps = {project};
  const composition = await selectComposition({serveUrl, id: 'Benchmark', inputProps, browserExecutable, chromiumOptions});
  const filename = `${Date.now()}_${exportFilename(project, format)}`;
  const outputLocation = path.join(directory, filename);
  if (format === 'png') {
    await renderStill({serveUrl, composition, inputProps, output: outputLocation, imageFormat: 'png', frame: composition.durationInFrames - 1, browserExecutable, chromiumOptions});
  } else {
    const encoding = format === 'mp4'
      ? {codec: 'h264' as const, pixelFormat: 'yuv420p' as const, hardwareAcceleration, videoBitrate: '20M'}
      : {codec: 'prores' as const, proResProfile: '4444' as const, pixelFormat: 'yuva444p10le' as const, hardwareAcceleration: 'disable' as const};
    await renderMedia({serveUrl, composition, inputProps, ...encoding, chromiumOptions, colorSpace: 'bt709', imageFormat: 'png', outputLocation, browserExecutable, concurrency: 2, onProgress: ({progress}) => onProgress(progress)});
  }
  onProgress(1);
  return {filename, outputLocation};
}
