/**
 * One-time data migration script: Supabase → Neon.
 *
 * Usage:
 *   1. Configure SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL in .env
 *   2. Run the Neon schema first:
 *        psql "$DATABASE_URL" -f migrations/001_init_neon.sql
 *   3. Run this script:
 *        npx tsx scripts/migrate-from-supabase.ts
 *
 * The script reads each table from Supabase (via the PostgREST API, paginated)
 * and bulk-inserts into Neon. Foreign-key order is preserved.
 *
 * NOTE: employees.user_id was previously a uuid referencing auth.users. In Neon
 * it's plain text (Clerk user ids). The migrator copies the raw uuid string —
 * you'll need to update each row's user_id with the corresponding Clerk user
 * id after creating Clerk accounts for your team.
 */

import 'dotenv/config';
import { Pool } from 'pg';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DATABASE_URL = process.env.DATABASE_URL;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment');
  process.exit(1);
}
if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL in environment');
  process.exit(1);
}

const TABLES_IN_ORDER = [
  'employees',
  'projects',
  'timesheets',
  'timesheet_entries',
  'daily_reports',
  'daily_expenses',
  'assets',
  'machine_checklists',
] as const;

const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function fetchAll(table: string): Promise<Record<string, unknown>[]> {
  const pageSize = 1000;
  let from = 0;
  const out: Record<string, unknown>[] = [];

  while (true) {
    const url = `${SUPABASE_URL}/rest/v1/${table}?select=*&order=created_at.asc`;
    const response = await fetch(url, {
      headers: {
        apikey: SUPABASE_KEY!,
        Authorization: `Bearer ${SUPABASE_KEY!}`,
        Range: `${from}-${from + pageSize - 1}`,
        'Range-Unit': 'items',
        Prefer: 'count=exact',
      },
    });
    if (!response.ok) {
      throw new Error(`Supabase ${table} fetch failed: ${response.status} ${await response.text()}`);
    }
    const page = (await response.json()) as Record<string, unknown>[];
    out.push(...page);
    if (page.length < pageSize) break;
    from += pageSize;
  }
  return out;
}

async function bulkInsert(table: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const columns = Object.keys(rows[0]);
  const placeholders: string[] = [];
  const values: unknown[] = [];

  rows.forEach((row, rowIdx) => {
    const slots = columns.map((_, colIdx) => `$${rowIdx * columns.length + colIdx + 1}`);
    placeholders.push(`(${slots.join(', ')})`);
    columns.forEach((col) => values.push(row[col] ?? null));
  });

  const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders.join(', ')}
               ON CONFLICT (id) DO NOTHING`;
  await pool.query(sql, values);
}

async function main() {
  console.log(`Migrating data from ${SUPABASE_URL} → Neon`);
  for (const table of TABLES_IN_ORDER) {
    process.stdout.write(`  • ${table.padEnd(20)} `);
    try {
      const rows = await fetchAll(table);
      // Batch in chunks of 200 to keep parameter counts sane.
      for (let i = 0; i < rows.length; i += 200) {
        await bulkInsert(table, rows.slice(i, i + 200));
      }
      console.log(`${rows.length} rows`);
    } catch (err) {
      console.log(`FAILED (${(err as Error).message})`);
    }
  }
  await pool.end();
  console.log('Done. Remember to update employees.user_id with Clerk user ids.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
