import type { AiJob, AiJobDetails, AiProject, AiStatus, ProjectInput } from '../models/ai-studio';
import type { GpuSpec } from '../models/scene-spec';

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
  cancel: (id: string) => request<AiJob>(`jobs/${id}/cancel`, {}),
  retry: (id: string) =>
    request<AiJob>(`jobs/${id}/retry`, { idempotencyKey: crypto.randomUUID() }),
  artifactUrl: (id: string) => `/api/ai-studio/artifacts/${id}`,
};
