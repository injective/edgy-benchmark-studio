// Browser-safe contracts and statistics for reading FPS from a video's overlay.
import { z } from 'zod';

export const videoExtensions = ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'ts'] as const;
export const maxVideoBytes = 20 * 1024 ** 3;
export const maxAnalysisSeconds = 15 * 60;
/** Frames read per second of video. */
export const samplesPerSecond = 4;

/** A rectangle on the frame, as fractions of its width and height. */
export const regionSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().min(0.002).max(1),
    height: z.number().min(0.002).max(1),
  })
  .refine((r) => r.x + r.width <= 1.001 && r.y + r.height <= 1.001, 'The area leaves the frame.');
export type Region = z.infer<typeof regionSchema>;

export const fpsRequestSchema = z
  .object({
    videoId: z.uuid(),
    fps: regionSchema,
    /** Where the overlay prints its own 1% low, if it does. */
    low: regionSchema.nullable(),
    from: z.number().min(0),
    to: z.number().positive(),
  })
  .refine((v) => v.to - v.from >= 1, 'Pick at least one second of video.')
  .refine((v) => v.to - v.from <= maxAnalysisSeconds, 'Pick at most 15 minutes of video.');
export type FpsRequest = z.infer<typeof fpsRequestSchema>;

/** What the job stores: the request plus what the server knows about the video. */
export type FpsJobPayload = FpsRequest & { videoName: string; videoKey: string };

export type Video = {
  id: string;
  name: string;
  bytes: number;
  duration: number;
  width: number;
  height: number;
  createdAt: string;
};

export type FpsSample = { time: number; value: number | null };
export type FpsReport = {
  method: 'overlay';
  average: number;
  min: number;
  max: number;
  /** The overlay's own 1% low (median of its readings); null when it shows none. */
  onePercentLow: number | null;
  read: number;
  total: number;
  warnings: string[];
  samples: FpsSample[];
};

export type FpsResult = {
  id: string;
  state: string;
  createdAt: string;
  payload: FpsJobPayload;
};

export function parseReading(text: string) {
  const digits = text.match(/\d+/)?.[0];
  const value = Number(digits);
  return digits && value >= 1 && value <= 1000 ? value : null;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/**
 * Drops readings that are more than twice (or less than half) their neighbours' median:
 * in practice a lost or doubled digit rather than a real frame rate.
 */
export function withoutMisreads(values: (number | null)[]) {
  return values.map((value, i) => {
    if (value === null) return null;
    const near = values.slice(Math.max(0, i - 6), i + 7).filter((v): v is number => v !== null);
    const middle = median(near);
    return value > middle * 2 || value < middle / 2 ? null : value;
  });
}

const round = (value: number) => Math.round(value * 10) / 10;

export function summarise(fpsTexts: string[], lowTexts: string[] | null, from: number): FpsReport {
  const values = withoutMisreads(fpsTexts.map(parseReading));
  const good = values.filter((v): v is number => v !== null);
  if (!good.length)
    throw new Error('No number could be read. Draw the area tightly around the FPS digits.');
  const lows = lowTexts
    ? withoutMisreads(lowTexts.map(parseReading)).filter((v): v is number => v !== null)
    : [];
  const warnings: string[] = [];
  const share = good.length / values.length;
  if (share < 0.8)
    warnings.push(
      `Only ${Math.round(share * 100)}% of the frames could be read. Check the selected area.`,
    );
  if (lowTexts && !lows.length) warnings.push('The 1% low area could not be read.');
  return {
    method: 'overlay',
    average: round(good.reduce((sum, v) => sum + v, 0) / good.length),
    min: Math.min(...good),
    max: Math.max(...good),
    onePercentLow: lows.length ? round(median(lows)) : null,
    read: good.length,
    total: values.length,
    warnings,
    samples: values.map((value, i) => ({ time: from + i / samplesPerSecond, value })),
  };
}
