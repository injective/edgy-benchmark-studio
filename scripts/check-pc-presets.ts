import { deepStrictEqual, strictEqual } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { migrationDatabaseUrl } from '../backend/src/config/environment';
import { freshPcConfig, type PcPresetSummary } from '../src/models/pc-config';
import {
  hardwarePreset,
  visualPreset,
  type PcLibraryPreset,
  type PcLibraryKind,
} from '../src/models/pc-preset-libraries';

// Temporary records are removed by exact IDs and a unique verification name.
async function main() {
  const pool = new Pool({
    connectionString: migrationDatabaseUrl(),
    max: 1,
    enableChannelBinding: true,
    connectionTimeoutMillis: 15000,
  });
  const name = `Temporary PC API verification ${randomUUID()}`;
  const ids: string[] = [];
  async function request<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
    const response = await fetch(`http://127.0.0.1:5173/api/library/pc-preset-libraries${path}`, {
      method: body === undefined ? 'GET' : method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`PC API returned ${response.status}.`);
    return response.json() as Promise<T>;
  }
  try {
    const document = freshPcConfig();
    document.name = name;
    document.components[0].value = 'Verification processor';
    document.colors.background = '#123456';
    document.fonts.values = 'helvetica-thin';
    for (const kind of ['hardware', 'visual'] as const satisfies readonly PcLibraryKind[]) {
      const payload = kind === 'hardware' ? hardwarePreset(document) : visualPreset(document, name);
      const created = await request<PcLibraryPreset>(`/${kind}`, { document: payload });
      ids.push(created.id);
      deepStrictEqual((await request<PcLibraryPreset>(`/${kind}/${created.id}`)).document, payload);
      strictEqual(
        (await request<PcPresetSummary[]>(`/${kind}`)).some((item) => item.id === created.id),
        true,
      );
      const updated = await request<PcLibraryPreset>(
        `/${kind}/${created.id}`,
        { document: payload, revision: created.revision },
        'PUT',
      );
      strictEqual(updated.revision, created.revision + 1);
      deepStrictEqual(updated.document, payload);
      const stale = await fetch(
        `http://127.0.0.1:5173/api/library/pc-preset-libraries/${kind}/${created.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document: payload, revision: created.revision }),
        },
      );
      strictEqual(stale.status, 409);
      const wrongKind = kind === 'hardware' ? 'visual' : 'hardware';
      strictEqual(
        (
          await fetch(
            `http://127.0.0.1:5173/api/library/pc-preset-libraries/${wrongKind}/${created.id}`,
          )
        ).status,
        404,
      );
      const copy = await request<PcLibraryPreset>(`/${kind}`, { document: payload });
      ids.push(copy.id);
      strictEqual(copy.id === created.id, false);
      console.log(
        `PASS: ${kind} frontend proxy -> NestJS -> Neon create/list/reopen/update/copy/conflict/isolation.`,
      );
    }
  } finally {
    if (ids.length)
      await pool.query('DELETE FROM pc_preset_libraries WHERE id = ANY($1::uuid[]) AND name = $2', [
        ids,
        name,
      ]);
    await pool.end();
    console.log('Temporary PC verification records removed.');
  }
}
void main().catch(() => {
  console.error(
    'PC verification failed. Check migrations and npm start. Credentials are not logged.',
  );
  process.exitCode = 1;
});
