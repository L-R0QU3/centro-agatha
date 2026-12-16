/** Punto de entrada del paquete: lo importa el Worker (apps/web/worker/index.ts). */
export { createApp, type App } from "./app";
export type { AppEnv, Env } from "./env";
export { createDb } from "./db/client";
export { runRetention, type RetentionResult } from "./services/retention";
