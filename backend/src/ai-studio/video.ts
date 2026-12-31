import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ffmpeg = () => process.env.FFMPEG_BIN || 'ffmpeg';
const ffprobe = () => process.env.FFPROBE_BIN || 'ffprobe';
// An uploaded playlist must not make FFmpeg open the network or other protocols.
export const localOnly = ['-protocol_whitelist', 'file,pipe'];
const containers = /matroska|webm|mov|mp4|avi|mpegts/;

export async function probeVideo(path: string) {
  const { stdout } = await run(
    ffprobe(),
    [
      ...['-v', 'error', ...localOnly, '-select_streams', 'v:0'],
      ...['-show_entries', 'format=duration,format_name:stream=width,height:stream_side_data'],
      ...['-of', 'json', path],
    ],
    { timeout: 30_000 },
  );
  const { format, streams } = JSON.parse(stdout);
  const stream = streams?.[0];
  const duration = Number(format?.duration);
  if (!stream?.width || !duration || !containers.test(format.format_name))
    throw new Error('Not a readable video.');
  // Phone recordings store a rotation; FFmpeg applies it when decoding.
  const turned = stream.side_data_list?.some((d: any) => Math.abs(d.rotation ?? 0) % 180 === 90);
  const [width, height] = turned ? [stream.height, stream.width] : [stream.width, stream.height];
  return { duration, width: width as number, height: height as number };
}

/** One frame as JPEG, at most 1600 px wide, so any container can be shown in a browser. */
export async function frameAt(path: string, seconds: number) {
  const { stdout } = await run(
    ffmpeg(),
    [
      ...['-v', 'error', ...localOnly, '-ss', String(seconds), '-i', path, '-frames:v', '1'],
      ...['-vf', "scale='min(1600,iw)':-2", '-c:v', 'mjpeg', '-q:v', '3', '-f', 'image2', 'pipe:1'],
    ],
    { encoding: 'buffer', maxBuffer: 16 * 1024 * 1024, timeout: 30_000 },
  );
  return stdout;
}
