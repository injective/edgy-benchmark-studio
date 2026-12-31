// Reads the FPS counter that an overlay draws on the video: FFmpeg cuts out the area,
// Tesseract reads the digits, and src/models/fps.ts turns them into statistics.
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { localOnly, probeVideo } from '../../backend/src/ai-studio/video';
import { samplesPerSecond, summarise, type Region } from '../../src/models/fps';
import type { Execute } from './runner';

const run = promisify(execFile);
const glyphHeight = 96;
const border = 24;

/**
 * Turns one RGB crop into black digits on white. Overlay text is coloured, so brightness
 * is the strongest channel; Otsu picks the threshold and the rarer side is the text.
 */
export function toBlackOnWhite(rgb: Uint8Array, width: number, height: number) {
  const size = width * height;
  const value = new Uint8Array(size);
  const histogram = new Array<number>(256).fill(0);
  let total = 0;
  for (let i = 0; i < size; i++) {
    value[i] = Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
    histogram[value[i]]++;
    total += value[i];
  }
  let threshold = 127;
  let best = 0;
  for (let level = 0, below = 0, sum = 0; level < 256; level++) {
    below += histogram[level];
    sum += level * histogram[level];
    if (!below || below === size) continue;
    const spread = below * (size - below) * (sum / below - (total - sum) / (size - below)) ** 2;
    if (spread > best) [best, threshold] = [spread, level];
  }
  const bright = value.reduce((count, v) => count + (v > threshold ? 1 : 0), 0);
  const textIsBright = bright <= size / 2;
  const outWidth = width + border * 2;
  const outHeight = height + border * 2;
  const image = Buffer.alloc(outWidth * outHeight, 255);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (value[y * width + x] > threshold === textIsBright)
        image[(y + border) * outWidth + x + border] = 0;
  return Buffer.concat([Buffer.from(`P5\n${outWidth} ${outHeight}\n255\n`), image]);
}

/** Crops the area from every sampled frame and returns what Tesseract reads in each. */
async function readArea(
  video: string,
  size: { width: number; height: number },
  area: Region,
  range: { from: number; to: number },
  folder: string,
  signal: AbortSignal,
) {
  const aspect = (area.width * size.width) / (area.height * size.height);
  const width = Math.min(Math.max(Math.round((glyphHeight * aspect) / 2) * 2, 16), 960);
  const filter = [
    `fps=${samplesPerSecond}`,
    `crop=iw*${area.width}:ih*${area.height}:iw*${area.x}:ih*${area.y}`,
    `scale=${width}:${glyphHeight}:flags=lanczos`,
  ].join(',');
  const { stdout: pixels } = await run(
    process.env.FFMPEG_BIN || 'ffmpeg',
    [
      ...['-v', 'error', ...localOnly, '-ss', String(range.from), '-i', video],
      ...['-t', String(range.to - range.from), '-an', '-vf', filter],
      ...['-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'],
    ],
    { encoding: 'buffer', maxBuffer: 1024 ** 3, signal },
  );
  const frameBytes = width * glyphHeight * 3;
  const count = Math.floor(pixels.length / frameBytes);
  if (!count) throw new Error('The selected range has no frames.');
  const files: string[] = [];
  for (let i = 0; i < count; i++) {
    const file = join(folder, `${i}.pgm`);
    const frame = pixels.subarray(i * frameBytes, (i + 1) * frameBytes);
    await writeFile(file, toBlackOnWhite(frame, width, glyphHeight));
    files.push(file);
  }
  // One Tesseract run for all frames; it separates the pages with form feeds.
  const list = join(folder, 'frames.txt');
  await writeFile(list, files.join('\n'));
  try {
    const { stdout } = await run(
      process.env.TESSERACT_BIN || 'tesseract',
      [list, 'stdout', '--psm', '7', '-c', 'tessedit_char_whitelist=0123456789'],
      { maxBuffer: 16 * 1024 * 1024, signal },
    );
    const pages = stdout.split('\f');
    return files.map((_, i) => pages[i]?.trim() ?? '');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      throw new Error('Tesseract is not installed. On macOS: brew install tesseract');
    throw error;
  }
}

export const readFps: Execute = async (job, { signal, report }) => {
  const request = job.fps!;
  const root = resolve(process.env.AI_ARTIFACT_ROOT!);
  const video = resolve(root, request.videoKey);
  if (!video.startsWith(root + sep)) throw new Error('Invalid video path.');
  const info = await probeVideo(video).catch(() => {
    throw new Error('The video file is gone or unreadable.');
  });
  const range = { from: request.from, to: Math.min(request.to, info.duration) };
  const folder = await mkdtemp(join(tmpdir(), 'edgy-fps-'));
  try {
    report('analyzing', 10, 'Reading the FPS counter');
    const fps = await readArea(video, info, request.fps, range, folder, signal);
    let low: string[] | null = null;
    if (request.low) {
      report('analyzing', 60, 'Reading the 1% low counter');
      low = await readArea(video, info, request.low, range, folder, signal);
    }
    const result = summarise(fps, low, range.from);
    return [{ name: 'fps.json', content: Buffer.from(JSON.stringify(result)) }];
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};
