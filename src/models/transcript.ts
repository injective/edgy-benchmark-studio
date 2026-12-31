// Browser-safe contracts for video transcripts.
import { z } from 'zod';

export const transcriptLanguages = ['uk', 'en', 'ru'] as const;

/** Returns the video id of a YouTube link, or null for anything else. */
export function youtubeId(link: string) {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^(www|m)\./, '');
  const [first, second] = url.pathname.split('/').slice(1);
  const id =
    host === 'youtu.be'
      ? first
      : host !== 'youtube.com'
        ? null
        : first === 'watch'
          ? url.searchParams.get('v')
          : first === 'shorts' || first === 'live'
            ? second
            : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export const transcriptRequestSchema = z
  .object({
    url: z
      .string()
      .max(300)
      .refine((value) => youtubeId(value) !== null, 'Paste a link to a YouTube video.'),
    language: z.enum(transcriptLanguages),
    /** "auto" takes the author's subtitles when the video has them. */
    source: z.enum(['auto', 'model']),
    saveToDatabase: z.boolean(),
    saveToFile: z.boolean(),
  })
  .refine((value) => value.saveToDatabase || value.saveToFile, 'Choose where to save the text.');
export type TranscriptRequest = z.infer<typeof transcriptRequestSchema>;

export const segmentSchema = z.object({
  text: z.string().max(2000),
  start: z.number().min(0),
  end: z.number().min(0),
});
export type Segment = z.infer<typeof segmentSchema>;

export const transcriptResultSchema = z.object({
  title: z.string().max(300),
  source: z.enum(['subtitles', 'tinyasr']),
  segments: z.array(segmentSchema).min(1, 'No speech was found.').max(50_000),
});
export type TranscriptResult = z.infer<typeof transcriptResultSchema>;

/** Joins word-sized pieces into readable lines, breaking on sentences, pauses and length. */
export function toLines(pieces: Segment[]) {
  const lines: Segment[] = [];
  let open = false;
  for (const piece of pieces) {
    const text = piece.text.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const last = lines.at(-1);
    if (open && last && piece.start - last.end < 1.5 && last.text.length + text.length < 90) {
      last.text += ` ${text}`;
      last.end = piece.end;
    } else lines.push({ text, start: piece.start, end: piece.end });
    open = !/[.?!…]$/.test(text);
  }
  return lines;
}

export const toText = (lines: Segment[]) => `${lines.map((line) => line.text).join('\n')}\n`;

const stamp = (seconds: number) =>
  new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23).replace('.', ',');

export const toSrt = (lines: Segment[]) =>
  lines
    .map((line, i) => `${i + 1}\n${stamp(line.start)} --> ${stamp(line.end)}\n${line.text}\n`)
    .join('\n');

export type TranscriptSummary = {
  id: string;
  state: string;
  createdAt: string;
  title: string | null;
  request: TranscriptRequest;
};
export type TranscriptDetails = TranscriptSummary & {
  progress: number | null;
  error: string | null;
  events: { sequence: number; message: string }[];
  artifacts: { id: string; name: string }[];
  source: TranscriptResult['source'] | null;
  text: string | null;
};
