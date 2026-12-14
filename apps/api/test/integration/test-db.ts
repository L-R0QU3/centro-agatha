import { existsSync } from "node:fs";
import { resolve } from "node:path";

/**
 * URL de la base de pruebas: TEST_DATABASE_URL o, si no existe, la misma DATABASE_URL
 * con el sufijo _test en el nombre (centro_agatha → centro_agatha_test).
 */
export function testDatabaseUrl(): string {
  for (const file of [resolve(process.cwd(), ".env"), resolve(process.cwd(), "../../.env")]) {
    if (!process.env.DATABASE_URL && existsSync(file)) process.loadEnvFile(file);
  }
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;

  const base =
    process.env.DATABASE_URL ?? "postgres://agatha:agatha_dev@localhost:5433/centro_agatha";
  const url = new URL(base);
  const name = url.pathname.replace(/^\//, "") || "postgres";
  url.pathname = `/${name.endsWith("_test") ? name : `${name}_test`}`;
  return url.toString();
}
