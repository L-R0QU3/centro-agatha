import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// drizzle-kit no carga .env por sí solo: usamos el de apps/api o el de la raíz.
for (const file of [".env", "../../.env"]) {
  if (!process.env.DATABASE_URL && existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://agatha:agatha_dev@localhost:5433/centro_agatha",
  },
  strict: true,
  verbose: true,
});
