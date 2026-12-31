// Browser-safe contracts shared by the UI, the API and the worker.
import { z } from 'zod';
import { gpuSpecSchema, type GpuSpec } from './scene-spec.js';
import type { TranscriptRequest } from './transcript.js';
import type { FpsJobPayload } from './fps.js';

export const activeStates = [
  'planning',
  'researching',
  'analyzing',
  'generating',
  'building_scene',
  'previewing',
  'qa',
  'rendering',
  'cancel_requested',
] as const;
export const workerStages = [
  'planning',
  'researching',
  'analyzing',
  'generating',
  'building_scene',
  'previewing',
  'qa',
  'rendering',
] as const;
export const jobStates = ['queued', ...activeStates, 'completed', 'cancelled', 'failed'] as const;
export type JobState = (typeof jobStates)[number];
export type JobKind = 'demo' | 'analyze' | 'gpu_preview' | 'gpu_render' | 'transcribe' | 'fps';
export type Role = 'viewer' | 'editor' | 'admin' | 'owner';

export const isActive = (state: JobState) => (activeStates as readonly string[]).includes(state);
export const isFinished = (state: JobState) =>
  state === 'completed' || state === 'cancelled' || state === 'failed';

export const projectInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  vendor: z.string().trim().max(80).default(''),
  model: z.string().trim().max(120).default(''),
  brief: z.string().trim().max(2000).default(''),
});
export const jobInputSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('demo'), idempotencyKey: z.uuid() }),
  z.object({ kind: z.literal('analyze'), idempotencyKey: z.uuid(), spec: gpuSpecSchema }),
  z.object({
    kind: z.enum(['gpu_preview', 'gpu_render']),
    idempotencyKey: z.uuid(),
    spec: gpuSpecSchema,
  }),
]);
export const retrySchema = z.object({ idempotencyKey: z.uuid() });
export const claimSchema = z.object({ machineId: z.uuid() });
export const leaseSchema = z.object({ leaseToken: z.string().length(64) });
export const progressSchema = leaseSchema.extend({
  stage: z.enum(workerStages),
  progress: z.number().int().min(0).max(100).nullable(),
  message: z.string().max(300),
});
export const artifactNames = [
  'spec.json',
  'proposal.json',
  'manifest.json',
  'scene.blend',
  'asset.glb',
  'preview-front.png',
  'preview-angle.png',
  'preview-back.png',
  'preview-exploded.png',
  'animation.mp4',
  'transcript.txt',
  'transcript.srt',
  'fps.json',
] as const;
export const artifactNameSchema = z.enum(artifactNames);
export const referenceViews = ['front', 'back', 'side', 'other'] as const;
export const referenceViewSchema = z.enum(referenceViews);
export type ReferenceView = z.infer<typeof referenceViewSchema>;
export const maxReferences = 8;
export const maxReferenceBytes = 3_000_000;
export type AiReference = { id: string; view: ReferenceView; bytes: number };

export const failureSchema = leaseSchema.extend({ error: z.string().max(500) });

export type ProjectInput = z.input<typeof projectInputSchema>;
export type AiProject = z.output<typeof projectInputSchema> & { id: string; createdAt: string };
export type AiJob = {
  id: string;
  projectId: string;
  kind: JobKind;
  payload: GpuSpec | null;
  state: JobState;
  progress: number | null;
  attempts: number;
  error: string | null;
  createdAt: string;
};
export type AiJobDetails = AiJob & {
  events: { sequence: number; message: string; createdAt: string }[];
  artifacts: { id: string; name: string; bytes: number }[];
};
export type AiStatus = { enabled: boolean; workerOnline: boolean };
export type ClaimedJob = {
  id: string;
  /** Null for jobs that do not belong to a 3D project. */
  projectId: string | null;
  kind: JobKind;
  payload: GpuSpec | null;
  request?: TranscriptRequest;
  fps?: FpsJobPayload;
  leaseToken: string;
  leaseSeconds: number;
  project: { title: string; vendor: string; model: string; brief: string };
};
