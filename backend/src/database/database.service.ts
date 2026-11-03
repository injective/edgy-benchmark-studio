import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool?: Pool;
  private readonly database?: NodePgDatabase<typeof schema>;

  constructor() {
    if (process.env.DATABASE_URL) {
      this.pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 3,
        connectionTimeoutMillis: 15_000,
        idleTimeoutMillis: 10_000,
        enableChannelBinding: true,
      });
      // Avoid printing connection details (the URL contains the password).
      this.pool.on('error', () => console.error('Database connection interrupted.'));
      this.database = drizzle(this.pool, { schema });
    }
  }

  get configured(): boolean {
    return Boolean(this.database);
  }

  get db(): NodePgDatabase<typeof schema> {
    if (!this.database) {
      throw new ServiceUnavailableException(
        'Configure DATABASE_URL in .env.local or .env and restart the library API.',
      );
    }
    return this.database;
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool?.end();
  }
}
