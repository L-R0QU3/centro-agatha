/** pnpm db:seed (dev) · node dist/seed.js (Docker / producción con ALLOW_DEMO_SEED=true) */
import { createDb } from "../db/client";
import { seedDatabase } from "../db/seed";
import { parseEnv } from "../env";
import { createPool, explainDbError } from "../lib/db";

const env = parseEnv(process.env);

if (env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
  console.error(
    "[seed] Bloqueado: NODE_ENV=production. Define ALLOW_DEMO_SEED=true si de verdad quieres " +
      "reemplazar el contenido por los datos de demostración.",
  );
  process.exit(1);
}

const pool = createPool(env.DATABASE_URL);

try {
  console.log("[seed] Cargando datos de demostración…");
  const summary = await seedDatabase(createDb(pool));
  console.table(summary);
  console.log("[seed] Listo. (Admins y mensajes de contacto no se modifican.)");
} catch (error) {
  const hint = explainDbError(error, env.DATABASE_URL);
  if (hint) console.error(`[seed] ${hint}`);
  else console.error("[seed] Error:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
