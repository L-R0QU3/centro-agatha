/**
 * pnpm db:reset — SOLO desarrollo. Borra TODO (incluidos admins y mensajes),
 * vuelve a aplicar las migraciones desde cero y carga los datos de demostración.
 */
import { sql } from "drizzle-orm";
import { createDb } from "../db/client";
import { runMigrations } from "../db/migrate";
import { seedDatabase } from "../db/seed";
import { parseEnv } from "../env";
import { createPool, explainDbError } from "../lib/db";

const env = parseEnv(process.env);

if (env.NODE_ENV === "production") {
  console.error("[reset] Bloqueado: no se puede resetear la base de datos en producción.");
  process.exit(1);
}

const pool = createPool(env.DATABASE_URL);
const db = createDb(pool);

try {
  console.log("[reset] Eliminando esquemas public y drizzle…");
  await db.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
  await db.execute(sql`DROP SCHEMA public CASCADE`);
  await db.execute(sql`CREATE SCHEMA public`);
  console.log("[reset] Aplicando migraciones…");
  await runMigrations(pool);
  console.log("[reset] Cargando datos de demostración…");
  console.table(await seedDatabase(db));
  console.log("[reset] Listo.");
} catch (error) {
  const hint = explainDbError(error, env.DATABASE_URL);
  if (hint) console.error(`[reset] ${hint}`);
  else console.error("[reset] Error:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
