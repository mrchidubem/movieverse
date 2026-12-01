import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { DatabasePort, SqlParam } from "./port.js";

/** Node.js 22+ Built-In SQLite Adapter (Zero native gyp build dependencies, WAL enabled) */
export function createNodeSqlitePort(filename = ":memory:"): DatabasePort {
  if (filename !== ":memory:") {
    mkdirSync(dirname(filename), { recursive: true });
  }
  const raw = new DatabaseSync(filename);
  raw.exec("PRAGMA foreign_keys = ON;");
  if (filename !== ":memory:") {
    raw.exec("PRAGMA journal_mode = WAL;");
    raw.exec("PRAGMA busy_timeout = 5000;");
  }

  return {
    dialect: "node-sqlite",
    async all<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const stmt = raw.prepare(sql);
      return stmt.all(...params) as unknown as T[];
    },
    async first<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | null> {
      const stmt = raw.prepare(sql);
      const row = stmt.get(...params) as unknown as T | undefined;
      return row ?? null;
    },
    async run(sql: string, params: SqlParam[] = []): Promise<{ changes: number }> {
      const stmt = raw.prepare(sql);
      const res = stmt.run(...params);
      return { changes: Number(res.changes ?? 0) };
    },
    async batch(statements: { sql: string; params?: SqlParam[] }[]): Promise<void> {
      if (!statements.length) return;
      raw.exec("BEGIN IMMEDIATE;");
      try {
        for (const s of statements) {
          const stmt = raw.prepare(s.sql);
          stmt.run(...(s.params ?? []));
        }
        raw.exec("COMMIT;");
      } catch (err) {
        raw.exec("ROLLBACK;");
        throw err;
      }
    },
  };
}
