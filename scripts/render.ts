import {readFile} from 'node:fs/promises';
import {parseProject} from '../src/models/project';
import {renderProject} from './renderer';

const [jobPath, format = 'mov', ...flags] = process.argv.slice(2);
try {
  if (!jobPath || !['mov', 'mp4', 'png'].includes(format) || flags.some(flag => flag !== '--transparent')) throw new Error('Usage: npm run render -- <project.json> [mov|mp4|png] [--transparent]');
  const project = parseProject(JSON.parse(await readFile(jobPath, 'utf8')));
  if (flags.includes('--transparent')) project.settings.background = 'transparent';
  let last = -1;
  const result = await renderProject(project, format as 'png' | 'mov' | 'mp4', progress => {const percent = Math.floor(progress * 100); if (percent >= last + 10) {last = percent; console.log(`Rendering ${percent}%`);}});
  console.log(`Saved: ${result.outputLocation}`);
} catch (error) {
  console.error(`Render failed: ${error instanceof Error ? error.message : error}\nCheck Node.js, disk space and Chromium availability. First render needs internet to download Chromium. Set REMOTION_BROWSER_EXECUTABLE to a compatible Chrome executable if needed. Browser PNG export remains available.`);
  process.exitCode = 1;
}
