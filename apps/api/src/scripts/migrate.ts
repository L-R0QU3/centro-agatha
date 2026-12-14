/** pnpm db:migrate (dev) · node dist/migrate.js (producción) */
import { migrationsDir, runMigrations } from "../db/migrate";
import { parseEnv } from "../env";
import { createPool, explainDbError } from "../lib/db";

const env = parseEnv(process.env);
const pool = createPool(env.DATABASE_URL);

try {
  console.log(`[migrate] Aplicando migraciones desde ${migrationsDir()}…`);
  await runMigrations(pool);
  console.log("[migrate] Base de datos al día.");
} catch (error) {
  const hint = explainDbError(error, env.DATABASE_URL);
  if (hint) console.error(`[migrate] ${hint}`);
  else console.error("[migrate] Error:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
