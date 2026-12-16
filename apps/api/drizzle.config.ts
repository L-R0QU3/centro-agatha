import { defineConfig } from "drizzle-kit";

/**
 * drizzle-kit solo se usa para GENERAR migraciones SQL a partir del esquema.
 * Las migraciones las aplica Wrangler sobre D1:
 *   local  → pnpm db:migrate
 *   remota → pnpm db:migrate:remote
 */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./migrations",
  strict: true,
  verbose: true,
});
