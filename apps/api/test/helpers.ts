import { createApp } from "../src/app";
import { createDb, type Db } from "../src/db/client";
import type { Env } from "../src/env";
import { createTestD1 } from "./d1";

/**
 * App completa sobre un D1 en memoria. `request` usa app.request de Hono: la petición recorre
 * los mismos middlewares, rutas y manejo de errores que en producción.
 */
export async function createTestContext(extraEnv: Partial<Env> = {}) {
  const { db: d1, dispose } = await createTestD1();
  const env: Env = { DB: d1, ...extraEnv };
  const app = createApp();
  const db: Db = createDb(d1);

  const request = (path: string, init?: RequestInit) => app.request(path, init, env);
  const postJson = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  return { app, env, d1, db, request, postJson, dispose };
}
