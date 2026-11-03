import type { Project } from '../models/project';
import type { SavedTest, SavedTestSummary, VideoProjectSummary } from '../models/library';

async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/library${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      typeof data?.message === 'string'
        ? data.message
        : 'Start the library API with npm run backend.',
    );
  }
  return data as T;
}

export const libraryApi = {
  status: () => request<{ configured: boolean; ready: boolean }>('/status'),
  videoProjects: () => request<VideoProjectSummary[]>('/video-projects'),
  createVideoProject: (name: string) => request<VideoProjectSummary>('/video-projects', { name }),
  tests: (videoProjectId: string) =>
    request<SavedTestSummary[]>(`/tests?videoProjectId=${encodeURIComponent(videoProjectId)}`),
  test: (id: string) => request<SavedTest>(`/tests/${encodeURIComponent(id)}`),
  save: (videoProjectId: string, name: string, project: Project) =>
    request<{ id: string }>('/tests', {
      videoProjectId,
      name,
      project,
    }),
  backup: (id: string) => request<unknown>(`/video-projects/${encodeURIComponent(id)}/backup`),
};
