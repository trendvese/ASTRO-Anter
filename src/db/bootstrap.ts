import { pool } from "@/db";

const globalForSchema = globalThis as typeof globalThis & {
  __antarSchemaReady?: Promise<void>;
};

async function bootstrapSchema() {
  await pool.query(`
    create table if not exists birth_profiles (
      id uuid primary key,
      workspace_id text not null,
      name text not null,
      birth_date text not null,
      birth_time text not null,
      birth_place text not null,
      latitude double precision not null,
      longitude double precision not null,
      timezone text not null,
      time_accuracy text not null default 'exact',
      time_error double precision not null default 0,
      created_at timestamptz not null default now()
    )
  `);
  await pool.query(`create index if not exists profiles_workspace_idx on birth_profiles (workspace_id)`);
  await pool.query(`alter table birth_profiles add column if not exists time_accuracy text not null default 'exact'`);
  await pool.query(`alter table birth_profiles add column if not exists time_error double precision not null default 0`);

  await pool.query(`
    create table if not exists journal_entries (
      id uuid primary key,
      workspace_id text not null,
      profile_id uuid references birth_profiles(id) on delete set null,
      title text not null,
      content text not null,
      mood text not null default 'Reflective',
      created_at timestamptz not null default now()
    )
  `);
  await pool.query(`create index if not exists journal_workspace_idx on journal_entries (workspace_id)`);

  await pool.query(`
    create table if not exists saved_reports (
      id uuid primary key,
      workspace_id text not null,
      profile_id uuid not null references birth_profiles(id) on delete cascade,
      report_key text not null,
      title text not null,
      content text not null,
      created_at timestamptz not null default now()
    )
  `);
  await pool.query(`create unique index if not exists reports_profile_key_idx on saved_reports (workspace_id, profile_id, report_key)`);
}

export async function ensureDbSchema() {
  if (!globalForSchema.__antarSchemaReady) {
    globalForSchema.__antarSchemaReady = bootstrapSchema().catch((error) => {
      globalForSchema.__antarSchemaReady = undefined;
      throw error;
    });
  }
  await globalForSchema.__antarSchemaReady;
}
