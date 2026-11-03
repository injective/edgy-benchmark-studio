import { config } from 'dotenv';

// Neon CLI writes .env.local by default. Manual setup may use .env instead.
// Variables supplied by the operating system take priority over both files.
config({ path: ['.env.local', '.env'], quiet: true });

export function migrationDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  );
}
