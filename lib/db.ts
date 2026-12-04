import fs from "node:fs";
import path from "node:path";
import type { Client, ResultSet } from "@libsql/client";

export type SqlValue = string | number | null;

export type Db = {
  all(sql: string, args?: SqlValue[]): Promise<Record<string, unknown>[]>;
  get(sql: string, args?: SqlValue[]): Promise<Record<string, unknown> | undefined>;
  run(sql: string, args?: SqlValue[]): Promise<{ changes: number }>;
  exec(sql: string): Promise<void>;
};

const globalDb = globalThis as unknown as {
  bjDb?: Promise<Db>;
  bjReady?: Promise<void>;
};

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function databaseUrl(): string {
  return clean(process.env.DATABASE_URL) || clean(process.env.TURSO_DATABASE_URL) || "file:./data/waitlist.db";
}

function authToken(): string | undefined {
  return clean(process.env.DATABASE_AUTH_TOKEN) || clean(process.env.TURSO_AUTH_TOKEN);
}

function sqliteFilePath(url: string): string {
  let filePath = url.slice("file:".length);
  if (filePath.startsWith("//")) {
    const slash = filePath.indexOf("/", 2);
    filePath = slash >= 0 ? filePath.slice(slash) : filePath;
  }
  if (!path.isAbsolute(filePath)) {
    filePath = path.join(/*turbopackIgnore: true*/ process.cwd(), filePath);
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  return filePath;
}

function plainRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = typeof value === "bigint" ? Number(value) : value;
  }
  return out;
}

function rowsFromLibsql(result: ResultSet): Record<string, unknown>[] {
  return result.rows.map((row) => {
    const out: Record<string, unknown> = {};
    result.columns.forEach((column, index) => {
      const value = row[column] ?? row[index];
      out[column] = typeof value === "bigint" ? Number(value) : (value ?? null);
    });
    return out;
  });
}

function wrapLibsql(client: Client): Db {
  return {
    async all(sql, args = []) {
      const result = await client.execute({ sql, args });
      return rowsFromLibsql(result);
    },
    async get(sql, args = []) {
      const rows = await this.all(sql, args);
      return rows[0];
    },
    async run(sql, args = []) {
      const result = await client.execute({ sql, args });
      return { changes: Number(result.rowsAffected || 0) };
    },
    async exec(sql) {
      await client.execute(sql);
    },
  };
}

async function openFileDb(url: string): Promise<Db> {
  if (process.env.VERCEL) {
    throw new Error(
      "Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN on Vercel. A local SQLite file does not persist there.",
    );
  }
  const { DatabaseSync } = await import("node:sqlite");
  const database = new DatabaseSync(sqliteFilePath(url));
  database.exec("PRAGMA journal_mode = WAL");
  database.exec("PRAGMA busy_timeout = 3000");
  return {
    async all(sql, args = []) {
      const statement = database.prepare(sql);
      const rows = (args.length > 0 ? statement.all(...args) : statement.all()) as Array<Record<string, unknown>>;
      return rows.map((row) => plainRow(row));
    },
    async get(sql, args = []) {
      const statement = database.prepare(sql);
      const row = (args.length > 0 ? statement.get(...args) : statement.get()) as Record<string, unknown> | undefined;
      return row ? plainRow(row) : undefined;
    },
    async run(sql, args = []) {
      const statement = database.prepare(sql);
      const info = args.length > 0 ? statement.run(...args) : statement.run();
      return { changes: Number(info.changes) };
    },
    async exec(sql) {
      database.exec(sql);
    },
  };
}

async function openRemoteDb(url: string): Promise<Db> {
  const token = authToken();
  if (!token) {
    throw new Error("Set DATABASE_AUTH_TOKEN or TURSO_AUTH_TOKEN for the hosted database.");
  }
  const { createClient } = await import("@libsql/client/web");
  return wrapLibsql(createClient({ url, authToken: token }));
}

export function getDb(): Promise<Db> {
  if (!globalDb.bjDb) {
    const url = databaseUrl();
    const opening = (url.startsWith("file:") ? openFileDb(url) : openRemoteDb(url)).catch((error) => {
      globalDb.bjDb = undefined;
      throw error;
    });
    globalDb.bjDb = opening;
  }
  return globalDb.bjDb;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS parties (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    party_size INTEGER,
    quoted_minutes INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',
    created_at INTEGER NOT NULL,
    closed_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
    ip TEXT PRIMARY KEY,
    fails INTEGER NOT NULL,
    locked_until INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS parties_waiting_idx ON parties (status, created_at)`,
];

async function ensureSchema(db: Db): Promise<void> {
  for (const statement of SCHEMA) await db.exec(statement);
}

const SAMPLES: Array<[string, string, number | null, number, number]> = [
  ["Sam Rivera", "+17185550148", 4, 15, 22],
  ["Priya Shah", "+13475550190", null, 30, 12],
  ["Chris Alvarez", "+19175550162", 6, 20, 4],
];

export async function seedIfNeeded(): Promise<void> {
  const db = await getDb();
  await ensureSchema(db);
  if (process.env.SEED_DEMO === "false") {
    await db.run("INSERT INTO app_meta (key, value) VALUES ('seeded', '1') ON CONFLICT(key) DO NOTHING");
    return;
  }
  const claimed = await db.get(
    "INSERT INTO app_meta (key, value) VALUES ('seeded', '1') ON CONFLICT(key) DO NOTHING RETURNING key",
  );
  if (!claimed) return;
  const now = Date.now();
  try {
    for (const [name, phone, partySize, quotedMinutes, minutesAgo] of SAMPLES) {
      await db.run(
        `INSERT INTO parties (id, name, phone, party_size, quoted_minutes, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'waiting', ?)`,
        [crypto.randomUUID(), name, phone, partySize, quotedMinutes, now - minutesAgo * 60_000],
      );
    }
  } catch (error) {
    await db.run("DELETE FROM app_meta WHERE key = 'seeded'");
    throw error;
  }
}

async function initialize(): Promise<void> {
  const db = await getDb();
  await ensureSchema(db);
  await seedIfNeeded();
}

export function ready(): Promise<void> {
  if (!globalDb.bjReady) {
    globalDb.bjReady = initialize().catch((error) => {
      globalDb.bjReady = undefined;
      throw error;
    });
  }
  return globalDb.bjReady;
}
