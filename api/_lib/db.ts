import { Pool, type PoolConfig } from 'pg';

// Cache the pool across serverless invocations.
declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
}

function buildConfig(): PoolConfig {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured');
  }
  return {
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30_000,
  };
}

export const pool: Pool = globalThis.__pgPool ?? new Pool(buildConfig());
if (process.env.NODE_ENV !== 'production') {
  globalThis.__pgPool = pool;
}
