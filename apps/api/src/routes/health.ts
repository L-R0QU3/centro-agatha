import type { HealthResponse } from "@centro-agatha/shared";
import { Router } from "express";
import type { DbChecker } from "../lib/db";
import { APP_VERSION } from "../version";

export function healthRouter(checkDb: DbChecker): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    const dbUp = await checkDb();
    const body: HealthResponse = {
      status: dbUp ? "ok" : "degraded",
      service: "centro-agatha-api",
      version: APP_VERSION,
      db: dbUp ? "up" : "down",
      uptimeSeconds: Math.round(process.uptime() * 10) / 10,
      timestamp: new Date().toISOString(),
    };
    res.status(dbUp ? 200 : 503).json(body);
  });

  return router;
}
