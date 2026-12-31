// Link -> author's subtitles, or audio -> TinyASR. Tools are spawned without a shell.
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import {
  toLines,
  toSrt,
  toText,
  youtubeId,
  type Segment,
  type TranscriptResult,
} from '../../src/models/transcript';
import type { Execute } from './runner';

const home = () => process.env.TRANSCRIBE_HOME || join(homedir(), '.local/share/edgy-studio/asr');

function run(
  command: string,
  args: string[],
  signal: AbortSignal,
  onLine?: (line: string) => void,
) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(command, args, { signal, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    let errors = '';
    if (onLine) createInterface({ input: child.stdout }).on('line', onLine);
    else child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (errors = (errors + chunk).slice(-2000)));
    child.on('error', (error: NodeJS.ErrnoException) =>
      reject(
        error.code === 'ENOENT'
          ? new Error(`${command} is not installed. Run: npm run transcribe:setup`)
          : error,
      ),
    );
    child.on('close', (code) =>
      code === 0
        ? resolve(output)
        : reject(new Error(errors.trim().split('\n').at(-1) || `${command} failed.`)),
    );
  });
}

/** YouTube's json3 subtitle format. */
export function parseSubtitles(json: string): Segment[] {
  const { events = [] } = JSON.parse(json) as {
    events?: { tStartMs?: number; dDurationMs?: number; segs?: { utf8?: string }[] }[];
  };
  return events.flatMap(({ tStartMs = 0, dDurationMs = 0, segs }) => {
    const text = (segs ?? [])
      .map((seg) => seg.utf8 ?? '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    return text ? [{ text, start: tStartMs / 1000, end: (tStartMs + dDurationMs) / 1000 }] : [];
  });
}

export const transcribe: Execute = async (job, { signal, report, saveTranscript }) => {
  const request = job.request!;
  const ytdlp = process.env.YTDLP_BIN || join(home(), 'bin/yt-dlp');
  // The link is rebuilt from the video id, so nothing else from the input reaches the tool.
  const url = `https://www.youtube.com/watch?v=${youtubeId(request.url)}`;
  const common = ['--ignore-config', '--no-playlist', '--js-runtimes', 'node'];
  const work = await mkdtemp(join(tmpdir(), 'edgy-asr-'));
  try {
    report('researching', 5, 'Reading the video page');
    const info = JSON.parse(await run(ytdlp, [...common, '-J', url], signal)) as {
      title?: string;
      duration?: number;
      is_live?: boolean;
      subtitles?: Record<string, unknown>;
    };
    if (info.is_live) throw new Error('Live streams cannot be transcribed.');
    let pieces: Segment[] = [];
    let source: TranscriptResult['source'] = 'subtitles';
    const track = Object.keys(info.subtitles ?? {}).find(
      (key) => key === request.language || key.startsWith(`${request.language}-`),
    );
    if (request.source === 'auto' && track) {
      report('researching', 30, 'Downloading the subtitles');
      await run(
        ytdlp,
        [...common, '--skip-download', '--write-subs', '--sub-langs', track].concat([
          '--sub-format',
          'json3',
          '-o',
          join(work, 'subs'),
          url,
        ]),
        signal,
      );
      const file = (await readdir(work)).find((name) => name.endsWith('.json3'));
      if (file) pieces = parseSubtitles(await readFile(join(work, file), 'utf8'));
    }
    if (!pieces.length) {
      source = 'tinyasr';
      report('researching', 10, 'Downloading the audio');
      await run(ytdlp, [...common, '-f', 'bestaudio', '-o', join(work, 'audio'), url], signal);
      report('analyzing', 20, 'Recognising speech');
      const pcm = join(work, 'audio.f32');
      await run(
        process.env.FFMPEG_BIN || 'ffmpeg',
        ['-loglevel', 'error', '-i', join(work, 'audio')].concat([
          '-ac',
          '1',
          '-ar',
          '16000',
          '-f',
          'f32le',
          pcm,
        ]),
        signal,
      );
      const duration = info.duration || 1;
      await run(
        join(home(), 'bin/transcribe'),
        [join(home(), 'models/en-ru-uk.tzf'), join(home(), 'models/silero_vad.onnx')].concat([
          request.language,
          pcm,
        ]),
        signal,
        (line) => {
          const value = JSON.parse(line) as Segment[] | { position: number };
          if (Array.isArray(value)) pieces.push(...value);
          else {
            const done = Math.min(value.position / duration, 1);
            report('analyzing', 20 + Math.round(done * 75), '');
          }
        },
      );
    }
    const segments = toLines(pieces);
    if (!segments.length) throw new Error('No speech was found.');
    await saveTranscript({ title: (info.title ?? '').slice(0, 300), source, segments });
    return request.saveToFile
      ? [
          { name: 'transcript.txt', content: Buffer.from(toText(segments)) },
          { name: 'transcript.srt', content: Buffer.from(toSrt(segments)) },
        ]
      : [];
  } finally {
    await rm(work, { recursive: true, force: true });
  }
};
