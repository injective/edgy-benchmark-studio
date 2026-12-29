// Local AI Studio profile: node scripts/local-ai.mjs setup | migrate | start
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join } from 'node:path';
import { parse } from 'dotenv';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const file = '.env.local-ai';
const command = process.argv[2];
const env = { ...process.env, EDGY_MODE: 'local' };
const run = (program, args) =>
  spawn(program, args, { stdio: 'inherit', env, shell: process.platform === 'win32' }).on(
    'exit',
    (code) => (process.exitCode = code ?? 1),
  );

if (command === 'setup') {
  if (!existsSync(file)) {
    const url = `postgresql://${encodeURIComponent(userInfo().username)}@127.0.0.1:5432/edgy_local`;
    writeFileSync(
      file,
      [
        '# Local AI Studio profile. Never commit this file.',
        `DATABASE_URL=${url}`,
        `AI_WORKER_TOKEN=${randomBytes(32).toString('hex')}`,
        `AI_MACHINE_ID=${randomUUID()}`,
        `AI_ARTIFACT_ROOT=${join(homedir(), '.local', 'share', 'edgy-studio', 'artifacts')}`,
        '',
      ].join('\n'),
      { mode: 0o600 },
    );
    console.log(`Created ${file}. Edit DATABASE_URL if your local PostgreSQL needs a password.`);
  }
  const target = new URL(parse(readFileSync(file)).DATABASE_URL);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname))
    throw new Error('DATABASE_URL must point to this computer.');
  const name = target.pathname.slice(1);
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('Use a simple database name.');
  target.pathname = '/postgres';
  const client = new pg.Client({ connectionString: target.href });
  await client.connect();
  const found = await client.query('select 1 from pg_database where datname = $1', [name]);
  if (!found.rowCount) await client.query(`create database ${name}`);
  console.log(found.rowCount ? `Database ${name} exists.` : `Database ${name} created.`);
  await client.end();
} else if (command === 'migrate') {
  run('npm', ['run', 'db:migrate']);
} else if (command === 'start') {
  run('npx', [
    'concurrently',
    '--kill-others',
    '--names',
    'app,worker',
    'npm:start',
    'npm:ai:worker',
  ]);
} else {
  console.error('Usage: node scripts/local-ai.mjs setup | migrate | start');
  process.exitCode = 1;
}
