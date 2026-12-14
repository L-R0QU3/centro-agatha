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

/** Extrae el código de error de pg / Node (Drizzle a veces lo envuelve en `cause`). */
function errorCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: unknown };
  if (typeof e?.code === "string") return e.code;
  if (e?.cause) return errorCode(e.cause);
  return undefined;
}

/**
 * Traduce los errores de conexión más comunes a un mensaje con pistas para resolverlos.
 * Devuelve undefined si el error no es de conexión.
 */
export function explainDbError(error: unknown, connectionString: string): string | undefined {
  let host = "el servidor";
  try {
    const url = new URL(connectionString);
    host = `${url.hostname}:${url.port || "5432"}`;
  } catch {
    // URL inválida: se usa el texto genérico
  }
  switch (errorCode(error)) {
    case "28P01":
      return (
        `PostgreSQL en ${host} rechazó el usuario o la contraseña. Si los datos de tu .env son ` +
        `correctos, probablemente OTRO PostgreSQL está usando ese puerto (una instalación nativa ` +
        `de Windows o el contenedor de otro proyecto). Revisa con: netstat -ano | findstr :${host.split(":")[1]}`
      );
    case "ECONNREFUSED":
      return `No hay ningún PostgreSQL escuchando en ${host}. Levántalo con: pnpm db:up`;
    case "3D000":
      return `La base de datos no existe en ${host}. Revisa POSTGRES_DB y DATABASE_URL en tu .env.`;
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return `No se pudo resolver el host de la base de datos (${host}). Revisa DATABASE_URL.`;
    default:
      return undefined;
  }
}
