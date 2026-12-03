import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { bundle } from '@remotion/bundler';
import { ensureBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { parseProject, type Project } from '../src/models/project';
import { exportFilename } from '../src/utils/chart';
import { pcRenderRequestSchema, type PcCompositionProps } from '../src/models/pc-render';
import {
  conclusionRenderRequestSchema,
  type ConclusionCompositionProps,
} from '../src/models/conclusion-render';

const root = path.resolve(import.meta.dirname, '..');
export async function renderPcConfiguration(
  input: PcCompositionProps,
  onProgress: (progress: number) => void = () => {},
) {
  const props = pcRenderRequestSchema.parse(input);
  const slug =
    props.document.name
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .slice(0, 80) || 'pc-configuration';
  return renderComposition(
    'PcConfiguration',
    props,
    { background: 'solid', renderDevice: props.options.renderDevice },
    props.options.videoFormat,
    `${slug}-pc-configuration.${props.options.videoFormat}`,
    onProgress,
  );
}
export async function renderProject(
  input: Project,
  format: 'png' | 'mov' | 'mp4',
  onProgress: (progress: number) => void = () => {},
) {
  const project = parseProject(input);
  return renderComposition(
    'Benchmark',
    { project },
    project.settings,
    format,
    exportFilename(project, format),
    onProgress,
  );
}

export async function renderConclusionGroup(
  input: ConclusionCompositionProps,
  onProgress: (progress: number) => void = () => {},
) {
  const props = conclusionRenderRequestSchema.parse(input);
  const slug =
    props.group.name
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .slice(0, 80) || 'performance-summary';
  const scope = props.page === null ? 'all-slides' : `slide-${props.page + 1}`;
  return renderComposition(
    'Conclusions',
    props,
    { background: 'solid', renderDevice: props.options.renderDevice },
    props.options.videoFormat,
    `${slug}-${scope}.${props.options.videoFormat}`,
    onProgress,
  );
}

async function renderComposition(
  id: string,
  inputProps: Record<string, unknown>,
  settings: { background: string; renderDevice: string },
  format: 'png' | 'mov' | 'mp4',
  name: string,
  onProgress: (progress: number) => void,
) {
  const directory = path.join(root, 'exports');
  await mkdir(directory, { recursive: true });
  await ensureBrowser({ browserExecutable: process.env.REMOTION_BROWSER_EXECUTABLE });
  // The server outlives editor changes. Build the current composition for each job.
  const serveUrl = await bundle({
    entryPoint: path.join(root, 'remotion/index.ts'),
    // Shared models use .js imports for the compiled Node backend. Resolve their
    // TypeScript sources when bundling either composition for Chromium.
    webpackOverride: (config) => ({
      ...config,
      resolve: {
        ...config.resolve,
        extensionAlias: { ...config.resolve?.extensionAlias, '.js': ['.js', '.ts', '.tsx'] },
      },
    }),
  });
  const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE;
  if (format === 'mp4' && settings.background === 'transparent')
    throw new Error('MP4 does not support transparency. Choose a solid background or MOV.');
  const chromiumOptions = {
    gl: settings.renderDevice === 'cpu' ? ('swangle' as const) : ('angle' as const),
  };
  const hardwareAcceleration =
    settings.renderDevice === 'cpu'
      ? ('disable' as const)
      : settings.renderDevice === 'gpu'
        ? ('required' as const)
        : ('if-possible' as const);
  const composition = await selectComposition({
    serveUrl,
    id,
    inputProps,
    browserExecutable,
    chromiumOptions,
  });
  const filename = `${Date.now()}_${name}`;
  const outputLocation = path.join(directory, filename);
  if (format === 'png') {
    await renderStill({
      serveUrl,
      composition,
      inputProps,
      output: outputLocation,
      imageFormat: 'png',
      frame: composition.durationInFrames - 1,
      browserExecutable,
      chromiumOptions,
    });
  } else {
    const encoding =
      format === 'mp4'
        ? {
            codec: 'h264' as const,
            pixelFormat: 'yuv420p' as const,
            hardwareAcceleration,
            videoBitrate: '20M',
          }
        : {
            codec: 'prores' as const,
            proResProfile: '4444' as const,
            pixelFormat: 'yuva444p10le' as const,
            hardwareAcceleration: 'disable' as const,
          };
    await renderMedia({
      serveUrl,
      composition,
      inputProps,
      ...encoding,
      chromiumOptions,
      colorSpace: 'bt709',
      imageFormat: 'png',
      outputLocation,
      browserExecutable,
      concurrency: 2,
      onProgress: ({ progress }) => onProgress(progress),
    });
  }
  onProgress(1);
  return { filename, outputLocation };
}
