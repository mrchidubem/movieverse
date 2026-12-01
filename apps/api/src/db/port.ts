import { INITIAL_SCHEMA_STATEMENTS } from "./schema-sql.js";

/**
 * Universal Dependency Inversion Database Port (SPECIAL_3 PART 1B).
 * Identical async contract backed by Cloudflare D1 at the edge and `node:sqlite` on Node.js.
 */
export type SqlParam = string | number | null;

export interface DatabasePort {
  readonly dialect: "d1" | "node-sqlite";
  all<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | null>;
  run(sql: string, params?: SqlParam[]): Promise<{ changes: number }>;
  batch(statements: { sql: string; params?: SqlParam[] }[]): Promise<void>;
}

/** Cloudflare Workers D1 Adapter */
export function createD1DatabasePort(d1: D1Database): DatabasePort {
  return {
    dialect: "d1",
    async all<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const res = await stmt.all<T>();
      return res.results ?? [];
    },
    async first<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | null> {
      const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const row = await stmt.first<T>();
      return row ?? null;
    },
    async run(sql: string, params: SqlParam[] = []): Promise<{ changes: number }> {
      const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const res = await stmt.run();
      return { changes: Number(res.meta?.changes ?? 0) };
    },
    async batch(statements: { sql: string; params?: SqlParam[] }[]): Promise<void> {
      if (!statements.length) return;
      const prepared = statements.map((s) =>
        s.params?.length ? d1.prepare(s.sql).bind(...s.params) : d1.prepare(s.sql)
      );
      await d1.batch(prepared);
    },
  };
}

const migratedPorts = new WeakSet<DatabasePort>();

export async function ensureSchema(db: DatabasePort): Promise<void> {
  if (migratedPorts.has(db)) return;
  await db.batch(INITIAL_SCHEMA_STATEMENTS.map((sql) => ({ sql })));
  migratedPorts.add(db);
}
