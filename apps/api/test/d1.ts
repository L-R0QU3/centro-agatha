import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getPlatformProxy } from "wrangler";

const MIGRATIONS_DIR = resolve(import.meta.dirname, "../migrations");
const CONFIG_PATH = resolve(import.meta.dirname, "wrangler.test.jsonc");

/** Sentencias de todas las migraciones, en orden (separadas por "--> statement-breakpoint"). */
export function migrationStatements(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((file) => /^\d{4}_.+\.sql$/.test(file))
    .sort()
    .flatMap((file) =>
      readFileSync(resolve(MIGRATIONS_DIR, file), "utf8").split("--> statement-breakpoint"),
    )
    .map((statement) => statement.trim())
    .filter((statement) => statement.replace(/--.*$/gm, "").trim().length > 0);
}

/**
 * D1 local real (el mismo motor que usa Wrangler en desarrollo), en memoria y con todas las
 * migraciones aplicadas. Cada llamada crea una base nueva y aislada.
 */
export async function createTestD1(): Promise<{ db: D1Database; dispose: () => Promise<void> }> {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: CONFIG_PATH,
    persist: false,
  });
  const db = proxy.env.DB;
  for (const statement of migrationStatements()) {
    await db.prepare(statement).run();
  }
  return { db, dispose: () => proxy.dispose() };
}

/** Limitador falso para tests: permite `allowed` llamadas y luego rechaza. */
export function fakeLimiter(allowed: number): RateLimit {
  let calls = 0;
  return {
    limit: async () => ({ success: ++calls <= allowed }),
  };
}
