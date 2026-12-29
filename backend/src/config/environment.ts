import { config } from 'dotenv';

export const isLocalProfile = () => process.env.EDGY_MODE === 'local';

/** The local profile must never reach a remote database by accident. */
export function assertLoopbackDatabase(url: string | undefined): void {
  const parsed = url ? new URL(url) : undefined;
  if (
    !parsed ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) ||
    parsed.searchParams.has('host') ||
    parsed.searchParams.has('hostaddr')
  ) {
    throw new Error('The local profile requires a loopback DATABASE_URL in .env.local-ai.');
  }
}

if (isLocalProfile()) {
  // Only .env.local-ai, overriding anything inherited, so Neon credentials cannot leak in.
  delete process.env.DATABASE_URL;
  delete process.env.DATABASE_URL_DIRECT;
  delete process.env.DATABASE_URL_UNPOOLED;
  config({ path: '.env.local-ai', override: true, quiet: true });
  assertLoopbackDatabase(process.env.DATABASE_URL);
} else {
  // Neon CLI writes .env.local by default. Manual setup may use .env instead.
  // Variables supplied by the operating system take priority over both files.
  config({ path: ['.env.local', '.env'], quiet: true });
}

export function migrationDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  );
}
