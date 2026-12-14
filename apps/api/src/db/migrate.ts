import { resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type pg from "pg";
import { createDb } from "./client";

/** Carpeta de migraciones SQL (apps/api/drizzle). Los scripts se ejecutan desde apps/api. */
export function migrationsDir(): string {
  return process.env.MIGRATIONS_DIR ?? resolve(process.cwd(), "drizzle");
}

export async function runMigrations(pool: pg.Pool): Promise<void> {
  await migrate(createDb(pool), { migrationsFolder: migrationsDir() });
}
