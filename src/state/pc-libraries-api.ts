import type {
  PcHardware,
  PcVisual,
  PcLibraryKind,
  PcLibraryPreset,
} from '../models/pc-preset-libraries';
import type { PcPresetSummary } from '../models/pc-config';

async function request<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  const response = await fetch(`/api/library/pc-preset-libraries/${path}`, {
    method: body === undefined ? 'GET' : method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(data?.message ?? 'Could not access PC preset libraries. Check the backend.');
  return data as T;
}
export const pcLibrariesApi = {
  list: (kind: PcLibraryKind) => request<PcPresetSummary[]>(kind),
  get: (kind: PcLibraryKind, id: string) =>
    request<PcLibraryPreset>(`${kind}/${encodeURIComponent(id)}`),
  save: (
    kind: PcLibraryKind,
    document: PcHardware | PcVisual,
    existing?: { id: string; revision: number },
  ) =>
    existing
      ? request<PcLibraryPreset>(
          `${kind}/${encodeURIComponent(existing.id)}`,
          { document, revision: existing.revision },
          'PUT',
        )
      : request<PcLibraryPreset>(kind, { document }),
};
