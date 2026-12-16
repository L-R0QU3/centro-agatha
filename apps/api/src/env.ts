import type { Db } from "./db/client";

/** Bindings del Worker (definidos en apps/web/wrangler.jsonc). */
export interface Env {
  /** Base de datos Cloudflare D1 */
  DB: D1Database;
  /** Limitador de envíos del formulario de contacto (Workers Rate Limiting). Opcional en tests. */
  CONTACT_LIMITER?: RateLimit;
}

/** Tipos de Hono para esta app: bindings + variables por request. */
export interface AppEnv {
  Bindings: Env;
  Variables: { db: Db };
}
