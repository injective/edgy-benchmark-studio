// Runs the trusted template in a job-owned temporary directory and process.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gpuSpecSchema } from '../../src/models/scene-spec';
import type { Execute } from './runner';

const script = fileURLToPath(new URL('./blender/gpu_template.py', import.meta.url));
const blender = process.env.BLENDER_BIN ?? '/Applications/Blender.app/Contents/MacOS/Blender';

/** Spawns with a fixed argument list (no shell). Aborting kills only this child. */
function run(
  program: string,
  args: string[],
  signal: AbortSignal,
  onLine?: (line: string) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(program, args, { signal, killSignal: 'SIGKILL' });
    let buffer = '';
    let tail = '';
    const read = (chunk: Buffer) => {
      tail = (tail + chunk).slice(-2000);
      const lines = (buffer + chunk).split('\n');
      buffer = lines.pop()!;
      lines.forEach((line) => onLine?.(line));
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) return resolve();
      console.error(tail);
      reject(new Error(`${program.split('/').pop()} exited with code ${code}.`));
    });
  });
}

export const renderGpu: Execute = async (job, { signal, report }) => {
  const spec = gpuSpecSchema.parse(job.payload);
  const mode = job.kind === 'gpu_render' ? 'render' : 'preview';
  const out = await mkdtemp(join(tmpdir(), 'edgy-blender-'));
  try {
    const config = join(out, 'job.json');
    await writeFile(config, JSON.stringify({ spec, mode, out }));
    report('building_scene', 2, 'Building the Blender scene');
    let announced = false;
    await run(
      blender,
      [
        '-b',
        '--factory-startup',
        '--disable-autoexec',
        '--python-exit-code',
        '1',
        '--python',
        script,
        '--',
        config,
      ],
      signal,
      (line) => {
        const match = /^PROGRESS (\d+) (\d+)/.exec(line);
        if (!match) return;
        const percent = Math.round((Number(match[1]) / Number(match[2])) * 90);
        const stage = mode === 'render' ? 'rendering' : 'previewing';
        report(
          stage,
          percent,
          announced ? '' : mode === 'render' ? 'Rendering frames' : 'Rendering previews',
        );
        announced = true;
      },
    );
    let names = [
      'preview-front.png',
      'preview-angle.png',
      'preview-back.png',
      'preview-exploded.png',
      'scene.blend',
      'asset.glb',
      'manifest.json',
    ];
    if (mode === 'render') {
      report('rendering', 92, 'Encoding MP4');
      await run(
        process.env.FFMPEG_BIN ?? 'ffmpeg',
        [
          '-y',
          '-loglevel',
          'error',
          '-framerate',
          '24',
          '-i',
          join(out, 'frame-%04d.png'),
          '-c:v',
          'libx264',
          '-crf',
          '18',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          join(out, 'animation.mp4'),
        ],
        signal,
      );
      names = ['animation.mp4'];
    }
    const files = await Promise.all(
      names.map(async (name) => ({ name, content: await readFile(join(out, name)) })),
    );
    return [{ name: 'spec.json', content: Buffer.from(JSON.stringify(spec, null, 2)) }, ...files];
  } finally {
    await rm(out, { recursive: true, force: true });
  }
};
