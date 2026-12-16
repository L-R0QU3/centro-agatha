import type { HealthResponse } from "@centro-agatha/shared";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import type { AppEnv } from "../env";
import { APP_VERSION } from "../version";

// En Workers no existe process.uptime(): se mide desde que el isolate cargó el módulo.
const startedAt = Date.now();

export const healthRoutes = new Hono<AppEnv>().get("/", async (c) => {
  let dbUp = true;
  try {
    await c.var.db.run(sql`SELECT 1`);
  } catch {
    dbUp = false;
  }
  const body: HealthResponse = {
    status: dbUp ? "ok" : "degraded",
    service: "centro-agatha-api",
    version: APP_VERSION,
    db: dbUp ? "up" : "down",
    uptimeSeconds: Math.round((Date.now() - startedAt) / 100) / 10,
    timestamp: new Date().toISOString(),
  };
  c.header("Cache-Control", "no-store");
  return c.json(body, dbUp ? 200 : 503);
});
