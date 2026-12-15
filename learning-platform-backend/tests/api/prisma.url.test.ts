import { describe, expect, it } from 'vitest';
import { resolveRuntimeDatabaseUrl } from '../../src/config/prisma';

describe('resolveRuntimeDatabaseUrl', () => {
  it('upgrades Supabase Session Pooler (:5432) to Transaction Pooler (:6543) on serverless', () => {
    const raw = 'postgresql://postgres.ref:secret@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres';
    const out = resolveRuntimeDatabaseUrl(raw, true);
    expect(out).toContain(':6543/postgres');
    expect(out).toContain('pgbouncer=true');
    expect(out).toContain('connection_limit=1');
  });

  it('leaves local PostgreSQL URL untouched', () => {
    const local = 'postgresql://postgres:postgres@localhost:5432/fsrs_platform_db';
    expect(resolveRuntimeDatabaseUrl(local, true)).toBe(local);
    expect(resolveRuntimeDatabaseUrl(local, false)).toBe(local);
  });
});
