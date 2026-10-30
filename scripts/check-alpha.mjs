import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import path from 'node:path';

// Decode RGBA directly: Remotion's bundled FFmpeg does not include alphaextract.
const require = createRequire(import.meta.url);
const [file, time = '0'] = process.argv.slice(2);
try {
  if (!file) throw new Error('Usage: npm run check:alpha -- <file.png|file.mov> [timeSeconds]');
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('This helper uses the Windows x64 Remotion package. Use a system FFmpeg on other platforms.');
  const directory = path.dirname(require.resolve('@remotion/compositor-win32-x64-msvc/package.json'));
  const probe = spawnSync(path.join(directory, 'ffprobe.exe'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,codec_name,pix_fmt,profile', '-of', 'json', file], {encoding: 'utf8'});
  if (probe.status !== 0) throw new Error(probe.stderr || probe.error?.message || 'FFprobe failed.');
  const stream = JSON.parse(probe.stdout).streams[0];
  const seek = path.extname(file).toLowerCase() === '.png' ? [] : ['-ss', time];
  const result = spawnSync(path.join(directory, 'ffmpeg.exe'), ['-v', 'error', ...seek, '-i', file, '-frames:v', '1', '-c:v', 'rawvideo', '-pix_fmt', 'rgba', '-f', 'image2pipe', 'pipe:1'], {maxBuffer: 256 * 1024 * 1024});
  if (result.status !== 0) throw new Error(result.stderr?.toString() || result.error?.message || 'FFmpeg decode failed.');
  if (result.stdout.length !== stream.width * stream.height * 4) throw new Error('No complete RGBA frame decoded; check the requested timestamp.');
  let minimum = 255, maximum = 0, transparent = 0, visible = 0;
  for (let i = 3; i < result.stdout.length; i += 4) {
    const alpha = result.stdout[i]; minimum = Math.min(minimum, alpha); maximum = Math.max(maximum, alpha);
    if (alpha === 0) transparent++; if (alpha > 0) visible++;
  }
  console.log(JSON.stringify({...stream, alpha: {minimum, maximum, transparentPixels: transparent, visiblePixels: visible}}, null, 2));
  if (!transparent || !visible) throw new Error('Expected both transparent background pixels and visible graphic pixels.');
  console.log('PASS: decoded frame contains transparent background and visible graphics.');
} catch (error) {console.error(error.message); process.exitCode = 1;}
