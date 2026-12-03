import { createServer, type IncomingMessage } from 'node:http';
import { createReadStream } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { parseProject } from '../src/models/project';
import { renderConclusionGroup, renderProject, renderPcConfiguration } from './renderer';
import { pcRenderRequestSchema } from '../src/models/pc-render';
import { conclusionRenderRequestSchema } from '../src/models/conclusion-render';

type Job = {
  id: string;
  state: 'rendering' | 'done' | 'failed';
  progress: number;
  filename?: string;
  outputLocation?: string;
  error?: string;
};
const jobs = new Map<string, Job>();
let busy = false;
const allowedHosts = new Set([
  '127.0.0.1:4174',
  '127.0.0.1:5173',
  'localhost:5173',
  '127.0.0.1:4173',
  'localhost:4173',
]);
const allowedOrigins = new Set([
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:4173',
  'http://localhost:4173',
]);
async function readBody(request: IncomingMessage) {
  let text = '';
  for await (const chunk of request) {
    text += chunk.toString();
    if (Buffer.byteLength(text) > 2_000_000) throw new Error('Request exceeds 2 MB.');
  }
  return JSON.parse(text);
}
const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'no-store');
  const reply = (status: number, value: unknown) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(value));
  };
  if (
    !allowedHosts.has(request.headers.host ?? '') ||
    (request.headers.origin && !allowedOrigins.has(request.headers.origin))
  ) {
    reply(403, { error: 'Only the local studio may access the renderer.' });
    return;
  }
  const url = new URL(request.url ?? '/', 'http://127.0.0.1:4174');
  try {
    if (request.method === 'GET' && url.pathname === '/api/health') {
      reply(200, { ready: true, busy });
      return;
    }
    if (
      request.method === 'POST' &&
      ['/api/renders', '/api/conclusion-renders', '/api/pc-renders'].includes(url.pathname)
    ) {
      if (!request.headers['content-type']?.startsWith('application/json')) {
        reply(415, { error: 'Use application/json.' });
        return;
      }
      if (busy) {
        reply(409, { error: 'A render is already running. Wait for it to finish.' });
        return;
      }
      const body = await readBody(request);
      const pc = url.pathname === '/api/pc-renders' ? pcRenderRequestSchema.parse(body) : null;
      const summary =
        url.pathname === '/api/conclusion-renders'
          ? conclusionRenderRequestSchema.parse(body)
          : null;
      const project = summary || pc ? null : parseProject(body);
      if (busy) {
        reply(409, { error: 'A render is already running. Wait for it to finish.' });
        return;
      }
      // Keep completed jobs bounded. Never accept output paths from requests.
      if (jobs.size >= 20) jobs.delete(jobs.keys().next().value!);
      const job: Job = { id: randomUUID(), state: 'rendering', progress: 0 };
      jobs.set(job.id, job);
      busy = true;
      reply(202, { id: job.id });
      const onProgress = (progress: number) => {
        job.progress = progress;
      };
      const rendering = pc
        ? renderPcConfiguration(pc, onProgress)
        : summary
          ? renderConclusionGroup(summary, onProgress)
          : renderProject(project!, project!.settings.videoFormat, onProgress);
      void rendering
        .then((result) => {
          Object.assign(job, result, { state: 'done' });
        })
        .catch((error) => {
          job.state = 'failed';
          job.error = `Render failed: ${error instanceof Error ? error.message : error}. Check Chromium download, disk space and Node.js. Try PNG export.`;
        })
        .finally(() => {
          busy = false;
        });
      return;
    }
    const match = /^\/api\/renders\/([a-f0-9-]+)(\/file)?$/.exec(url.pathname);
    if (request.method === 'GET' && match) {
      const job = jobs.get(match[1]);
      if (!job) {
        reply(404, { error: 'Render job not found.' });
        return;
      }
      if (!match[2]) {
        const { outputLocation: _path, ...status } = job;
        reply(200, status);
        return;
      }
      if (job.state !== 'done' || !job.outputLocation) {
        reply(409, { error: 'Render is not complete.' });
        return;
      }
      response.writeHead(200, {
        'Content-Type': job.filename?.endsWith('.mp4') ? 'video/mp4' : 'video/quicktime',
        'Content-Disposition': `attachment; filename="${job.filename}"`,
      });
      const stream = createReadStream(job.outputLocation);
      stream.on('error', () => response.destroy());
      stream.pipe(response);
      return;
    }
    reply(404, { error: 'Not found.' });
  } catch (error) {
    reply(400, { error: error instanceof Error ? error.message : 'Invalid request.' });
  }
});
server.on('error', (error) => {
  console.error(`Renderer could not start: ${error.message}`);
  process.exitCode = 1;
});
server.listen(4174, '127.0.0.1', () =>
  console.log('Local renderer ready: http://127.0.0.1:4174 (keep this terminal open)'),
);
