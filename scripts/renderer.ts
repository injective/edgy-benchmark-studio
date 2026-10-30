import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {parseProject, type Project} from '../src/models/project';
import {exportFilename} from '../src/utils/chart';

const root = path.resolve(import.meta.dirname, '..');
let bundlePromise: Promise<string> | undefined;
export async function renderProject(input: Project, format: 'png' | 'mov', onProgress: (progress: number) => void = () => {}) {
  const project = parseProject(input);
  const directory = path.join(root, 'exports');
  await mkdir(directory, {recursive: true});
  await ensureBrowser({browserExecutable: process.env.REMOTION_BROWSER_EXECUTABLE});
  bundlePromise ??= bundle({entryPoint: path.join(root, 'remotion/index.ts')}).catch(error => {bundlePromise = undefined; throw error;});
  const serveUrl = await bundlePromise;
  const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE;
  const inputProps = {project};
  const composition = await selectComposition({serveUrl, id: 'Benchmark', inputProps, browserExecutable});
  const filename = `${Date.now()}_${exportFilename(project, format)}`;
  const outputLocation = path.join(directory, filename);
  if (format === 'png') {
    await renderStill({serveUrl, composition, inputProps, output: outputLocation, imageFormat: 'png', frame: composition.durationInFrames - 1, browserExecutable});
  } else {
    await renderMedia({serveUrl, composition, inputProps, codec: 'prores', proResProfile: '4444', pixelFormat: 'yuva444p10le', imageFormat: 'png', outputLocation, browserExecutable, concurrency: 2, onProgress: ({progress}) => onProgress(progress)});
  }
  onProgress(1);
  return {filename, outputLocation};
}
