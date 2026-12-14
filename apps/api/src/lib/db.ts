import pg from "pg";

export type DbChecker = () => Promise<boolean>;

export function createPool(connectionString: string): pg.Pool {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  });
  // Si Postgres se reinicia (o Supabase se pausa) una conexión inactiva emite "error".
  // Sin este listener el proceso completo se caería; el pool abre conexiones nuevas solo.
  pool.on("error", (err) => {
    console.error("[db] Conexión inactiva perdida:", err.message);
  });
  return pool;
}

/** Devuelve una función que verifica si la base de datos responde. */
export function createDbChecker(pool: pg.Pool): DbChecker {
  return async () => {
    try {
      await pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  };
}
