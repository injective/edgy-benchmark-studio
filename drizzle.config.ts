import { migrationDatabaseUrl } from './backend/src/config/environment.js';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './backend/src/database/schema.ts',
  out: './backend/migrations',
  dbCredentials: {
    // Prefer the direct Neon connection for migrations, rather than its pooler.
    url: migrationDatabaseUrl() ?? '',
  },
});
