import '../../backend/src/config/environment';
import { runJob, type Send } from './runner';

const { AI_WORKER_TOKEN: token, AI_MACHINE_ID: machineId } = process.env;
if (process.env.EDGY_MODE !== 'local' || !token || !machineId) {
  console.error('The AI worker runs only in the local profile. Use npm run start:local-ai.');
  process.exit(1);
}

const send: Send = async (path, body) => {
  const response = await fetch(`http://127.0.0.1:4175/api/internal/worker/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok)
    throw Object.assign(new Error(`${path}: HTTP ${response.status}`), { status: response.status });
  return response.json();
};

console.log('AI worker (demo) is waiting for jobs.');
let lastError = '';
for (;;) {
  try {
    const { job } = await send('claim', { machineId });
    lastError = '';
    if (job) await runJob(job, send, Number(process.env.AI_DEMO_STEP_MS) || 2000);
    else await new Promise((done) => setTimeout(done, 2000));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message !== lastError) console.error(`Worker: ${message}`);
    lastError = message;
    await new Promise((done) => setTimeout(done, 3000));
  }
}
