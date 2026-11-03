import { migrationDatabaseUrl } from '../config/environment.js';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

async function main(): Promise<void> {
  const connectionString = migrationDatabaseUrl();
  if (!connectionString) {
    throw new Error('Missing database configuration.');
  }
  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 15_000,
    enableChannelBinding: true,
  });
  try {
    await migrate(drizzle(pool), { migrationsFolder: './backend/migrations' });
    console.log('Database migrations applied successfully.');
  } finally {
    await pool.end();
  }
}

void main().catch(() => {
  console.error(
    'Migration failed. Check DATABASE_URL_DIRECT or DATABASE_URL_UNPOOLED in .env.local / .env and the Neon project status. Credentials are not logged.',
  );
  process.exitCode = 1;
});
