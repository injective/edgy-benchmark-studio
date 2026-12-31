import '../../backend/src/config/environment';
import { renderGpu } from './blender';
import { transcribe } from './transcribe';
import { readFps } from './fps';
import { analyzePhotos } from './vision';
import { demo, runJob, type Client } from './runner';

const { AI_WORKER_TOKEN: token, AI_MACHINE_ID: machineId } = process.env;
if (process.env.EDGY_MODE !== 'local' || !token || !machineId) {
  console.error('The AI worker runs only in the local profile. Use npm run start:local-ai.');
  process.exit(1);
}

async function post(path: string, headers: Record<string, string>, body: BodyInit) {
  const response = await fetch(`http://127.0.0.1:4175/api/internal/worker/${path}`, {
    method: 'POST',
    headers: { ...headers, Authorization: `Bearer ${token}` },
    body,
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok)
    throw Object.assign(new Error(`${path}: HTTP ${response.status}`), { status: response.status });
  return response.json();
}
const client: Client = {
  send: (path, body) => post(path, { 'Content-Type': 'application/json' }, JSON.stringify(body)),
  upload: (path, leaseToken, content) =>
    post(
      path,
      { 'Content-Type': 'application/octet-stream', 'x-lease-token': leaseToken },
      new Uint8Array(content),
    ),
};

console.log('AI worker is waiting for jobs.');
let lastError = '';
for (;;) {
  try {
    const { job } = await client.send('claim', { machineId });
    lastError = '';
    if (job)
      await runJob(
        job,
        client,
        job.kind === 'demo'
          ? demo(Number(process.env.AI_DEMO_STEP_MS) || 2000)
          : job.kind === 'analyze'
            ? analyzePhotos
            : job.kind === 'transcribe'
              ? transcribe
              : job.kind === 'fps'
                ? readFps
                : renderGpu,
      );
    else await new Promise((done) => setTimeout(done, 2000));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message !== lastError) console.error(`Worker: ${message}`);
    lastError = message;
    await new Promise((done) => setTimeout(done, 3000));
  }
}
