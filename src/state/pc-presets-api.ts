import type { PcConfig, PcPreset, PcPresetSummary } from '../models/pc-config';

async function request<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  const response = await fetch(`/api/library/pc-presets${path}`, {
    method: body === undefined ? 'GET' : method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      data?.message ?? 'Could not access PC presets. Check that the backend is running.',
    );
  return data as T;
}
export const pcPresetsApi = {
  list: () => request<PcPresetSummary[]>(''),
  get: (id: string) => request<PcPreset>(`/${encodeURIComponent(id)}`),
  save: (document: PcConfig, existing?: { id: string; revision: number }) =>
    existing
      ? request<PcPreset>(
          `/${encodeURIComponent(existing.id)}`,
          { document, revision: existing.revision },
          'PUT',
        )
      : request<PcPreset>('', { document }),
};
