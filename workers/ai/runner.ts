// Phase 1 fake worker: exercises the queue protocol without any model or Blender.
import type { ClaimedJob } from '../../src/models/ai-studio';

export type Send = (path: string, body: unknown) => Promise<any>;

const steps = [
  ['planning', 10, 'Planning (demo)'],
  ['building_scene', 45, 'Building scene (demo)'],
  ['previewing', 80, 'Preparing preview (demo)'],
] as const;

export async function runJob(job: ClaimedJob, send: Send, stepMs: number) {
  const path = (action: string) => `jobs/${job.id}/${action}`;
  const { leaseToken } = job;
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  let cancelled = false;
  let lost = false;
  const beat = setInterval(
    () => {
      send(path('heartbeat'), { leaseToken }).then(
        (reply) => (cancelled ||= reply.cancelRequested),
        (error) => (lost ||= error.status === 409),
      );
    },
    Math.max(500, (job.leaseSeconds * 1000) / 4),
  );
  try {
    for (const [stage, progress, message] of steps) {
      const reply = await send(path('progress'), { leaseToken, stage, progress, message });
      cancelled ||= reply.cancelRequested;
      for (let waited = 0; waited < stepMs && !cancelled && !lost; waited += 200) await sleep(200);
      if (cancelled || lost) break;
    }
    if (lost) return;
    if (!cancelled) {
      const spec = { demo: true, project: job.project };
      await send(path('artifacts'), {
        leaseToken,
        name: 'spec.json',
        content: Buffer.from(JSON.stringify(spec, null, 2)).toString('base64'),
      });
    }
    // The server turns this into "cancelled" when cancellation was requested.
    await send(path('complete'), { leaseToken });
  } finally {
    clearInterval(beat);
  }
}
