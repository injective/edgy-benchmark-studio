import type {
  AiJob,
  AiJobDetails,
  AiProject,
  AiStatus,
  ProjectInput,
  AiReference,
  ReferenceView,
} from '../models/ai-studio';
import type { GpuSpec, Proposal } from '../models/scene-spec';
import type { TranscriptDetails, TranscriptRequest, TranscriptSummary } from '../models/transcript';

async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/ai-studio/${path}`, {
    ...(body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null)
    throw new Error(data?.message ?? 'The AI Studio API is unavailable.');
  return data;
}

export const aiStudioApi = {
  status: () => request<AiStatus>('status'),
  transcripts: () => request<TranscriptSummary[]>('transcripts'),
  transcript: (id: string) => request<TranscriptDetails>(`transcripts/${id}`),
  createTranscript: (input: TranscriptRequest) =>
    request<AiJob>('transcripts', { ...input, idempotencyKey: crypto.randomUUID() }),
  projects: () => request<AiProject[]>('projects'),
  createProject: (input: ProjectInput) => request<AiProject>('projects', input),
  jobs: (projectId: string) => request<AiJob[]>(`projects/${projectId}/jobs`),
  job: (id: string) => request<AiJobDetails>(`jobs/${id}`),
  enqueue: (projectId: string) =>
    request<AiJob>(`projects/${projectId}/jobs`, {
      kind: 'demo',
      idempotencyKey: crypto.randomUUID(),
    }),
  gpu: (projectId: string, kind: 'gpu_preview' | 'gpu_render', spec: GpuSpec) =>
    request<AiJob>(`projects/${projectId}/jobs`, {
      kind,
      spec,
      idempotencyKey: crypto.randomUUID(),
    }),
  analyze: (projectId: string, spec: GpuSpec) =>
    request<AiJob>(`projects/${projectId}/jobs`, {
      kind: 'analyze',
      spec,
      idempotencyKey: crypto.randomUUID(),
    }),
  references: (projectId: string) => request<AiReference[]>(`projects/${projectId}/references`),
  addReference: async (projectId: string, view: ReferenceView, photo: Blob) => {
    const response = await fetch(`/api/ai-studio/projects/${projectId}/references`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'x-view': view },
      body: photo,
    });
    if (!response.ok)
      throw new Error((await response.json().catch(() => null))?.message ?? 'Upload failed.');
  },
  removeReference: async (id: string) => {
    const response = await fetch(`/api/ai-studio/references/${id}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Could not remove the photo.');
  },
  referenceUrl: (id: string) => `/api/ai-studio/references/${id}`,
  proposal: (artifactId: string) => request<Proposal>(`artifacts/${artifactId}`),
  cancel: (id: string) => request<AiJob>(`jobs/${id}/cancel`, {}),
  retry: (id: string) =>
    request<AiJob>(`jobs/${id}/retry`, { idempotencyKey: crypto.randomUUID() }),
  artifactUrl: (id: string) => `/api/ai-studio/artifacts/${id}`,
};
