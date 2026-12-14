import pg from "pg";
import { runMigrations } from "../../src/db/migrate";
import { explainDbError } from "../../src/lib/db";
import { testDatabaseUrl } from "./test-db";

/** Crea la base de pruebas si no existe, la deja vacía y aplica todas las migraciones. */
export default async function setup(): Promise<void> {
  const testUrl = new URL(testDatabaseUrl());
  const dbName = testUrl.pathname.slice(1);
  if (!/^[a-z0-9_]+$/i.test(dbName)) throw new Error(`Nombre de BD de pruebas inválido: ${dbName}`);

  // 1. Conectarse a la BD "postgres" del mismo servidor para crear la de pruebas
  const adminUrl = new URL(testUrl);
  adminUrl.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  try {
    await admin.connect();
  } catch (error) {
    const hint =
      explainDbError(error, adminUrl.toString()) ??
      `No se pudo conectar a PostgreSQL en ${adminUrl.host}. ¿Está corriendo? (pnpm db:up)`;
    throw new Error(hint, { cause: error });
  }
  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (exists.rowCount === 0) await admin.query(`CREATE DATABASE "${dbName}"`);
  await admin.end();

  // 2. Dejarla limpia y migrada
  const pool = new pg.Pool({ connectionString: testUrl.toString() });
  try {
    await pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE");
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE");
    await pool.query("CREATE SCHEMA public");
    await runMigrations(pool);
  } finally {
    await pool.end();
  }
}
