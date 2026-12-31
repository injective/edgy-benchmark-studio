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
import type { FpsReport, FpsRequest, FpsResult, Video } from '../models/fps';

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

/** XMLHttpRequest, because fetch cannot report upload progress. */
function addVideo(file: File, onProgress: (percent: number) => void) {
  return new Promise<Video>((resolve, reject) => {
    const upload = new XMLHttpRequest();
    upload.open('POST', '/api/ai-studio/videos');
    upload.setRequestHeader('Content-Type', 'application/x-video');
    upload.setRequestHeader('x-file-name', encodeURIComponent(file.name));
    upload.responseType = 'json';
    upload.upload.onprogress = (event) => onProgress((event.loaded / file.size) * 100);
    upload.onload = () =>
      upload.status < 300
        ? resolve(upload.response)
        : reject(new Error(upload.response?.message ?? 'Upload failed.'));
    upload.onerror = () => reject(new Error('Upload failed.'));
    upload.send(file);
  });
}

export const aiStudioApi = {
  addVideo,
  videos: () => request<Video[]>('videos'),
  removeVideo: async (id: string) => {
    const response = await fetch(`/api/ai-studio/videos/${id}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Could not delete the video.');
  },
  frameUrl: (id: string, time: number) => `/api/ai-studio/videos/${id}/frame?time=${time}`,
  fpsResults: () => request<FpsResult[]>('fps'),
  analyseFps: (input: FpsRequest) =>
    request<AiJob>('fps', { ...input, idempotencyKey: crypto.randomUUID() }),
  fpsReport: (artifactId: string) => request<FpsReport>(`artifacts/${artifactId}`),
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
