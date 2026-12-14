import { createApp } from "./app";
import { createDb } from "./db/client";
import { parseEnv } from "./env";
import { createDbChecker, createPool } from "./lib/db";

const env = parseEnv(process.env);
const pool = createPool(env.DATABASE_URL);
const app = createApp({
  db: createDb(pool),
  checkDb: createDbChecker(pool),
  corsOrigins: env.CORS_ORIGINS,
});

const server = app.listen(env.PORT, () => {
  console.log(
    `[api] Centro Agatha API escuchando en http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
});

function shutdown(signal: string): void {
  console.log(`[api] ${signal} recibido, cerrando…`);
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
