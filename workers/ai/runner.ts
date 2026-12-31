// The queue protocol for one job: heartbeat, progress, cancellation and uploads.
import type { ClaimedJob, workerStages } from '../../src/models/ai-studio';
import type { TranscriptResult } from '../../src/models/transcript';

export type Client = {
  send: (path: string, body: unknown) => Promise<any>;
  upload: (path: string, leaseToken: string, content: Buffer) => Promise<unknown>;
};
export type Photo = { view: string; content: string };
export type Execute = (
  job: ClaimedJob,
  context: {
    signal: AbortSignal;
    photos: () => Promise<Photo[]>;
    saveTranscript: (result: TranscriptResult) => Promise<unknown>;
    report: (stage: (typeof workerStages)[number], progress: number, message: string) => void;
  },
) => Promise<{ name: string; content: Buffer }[]>;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', () => (clearTimeout(timer), done()), { once: true });
  });

export const demo =
  (stepMs: number): Execute =>
  async (job, { signal, report }) => {
    const steps = [
      ['planning', 10, 'Planning (demo)'],
      ['building_scene', 45, 'Building scene (demo)'],
      ['previewing', 80, 'Preparing preview (demo)'],
    ] as const;
    for (const [stage, progress, message] of steps) {
      report(stage, progress, message);
      await sleep(stepMs, signal);
      if (signal.aborted) return [];
    }
    const spec = { demo: true, project: job.project };
    return [{ name: 'spec.json', content: Buffer.from(JSON.stringify(spec, null, 2)) }];
  };

export async function runJob(job: ClaimedJob, client: Client, execute: Execute) {
  const path = (action: string) => `jobs/${job.id}/${action}`;
  const { leaseToken } = job;
  const controller = new AbortController();
  let lost = false;
  const stop = (reply: { cancelRequested?: boolean }) => {
    if (reply.cancelRequested) controller.abort();
  };
  const onError = (error: { status?: number }) => {
    if (error.status !== 409) return;
    lost = true;
    controller.abort();
  };
  const beat = setInterval(
    () => void client.send(path('heartbeat'), { leaseToken }).then(stop, onError),
    Math.max(500, (job.leaseSeconds * 1000) / 4),
  );
  // Progress calls are sent in order, one at a time.
  let reports = Promise.resolve();
  let lastProgress = -5;
  try {
    let files: Awaited<ReturnType<Execute>> = [];
    try {
      files = await execute(job, {
        signal: controller.signal,
        photos: async () =>
          (await client.send(path('references'), { leaseToken })).references as Photo[],
        saveTranscript: (result) =>
          client.upload(path('transcript'), leaseToken, Buffer.from(JSON.stringify(result))),
        report: (stage, progress, message) => {
          if (!message && progress - lastProgress < 5) return;
          lastProgress = progress;
          reports = reports.then(() =>
            client
              .send(path('progress'), { leaseToken, stage, progress, message })
              .then(stop, onError),
          );
        },
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        const reason = error instanceof Error ? error.message : String(error);
        await reports;
        await client.send(path('fail'), { leaseToken, error: reason.slice(0, 500) });
        return;
      }
    }
    await reports;
    if (lost) return;
    if (!controller.signal.aborted)
      for (const file of files)
        await client.upload(path(`files/${file.name}`), leaseToken, file.content);
    // The server turns this into "cancelled" when cancellation was requested.
    await client.send(path('complete'), { leaseToken });
  } finally {
    clearInterval(beat);
  }
}
