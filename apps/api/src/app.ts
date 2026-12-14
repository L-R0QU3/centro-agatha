import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import type { Db } from "./db/client";
import type { DbChecker } from "./lib/db";
import { errorHandler, notFoundHandler } from "./lib/errors";
import { contactRouter, type ContactRateLimit } from "./routes/contact";
import { healthRouter } from "./routes/health";
import { publicRouter } from "./routes/public";

export interface AppDeps {
  checkDb: DbChecker;
  corsOrigins: string[];
  /** Opcional para poder testear rutas que no tocan la BD (p. ej. /api/health) sin una conexión real */
  db?: Db;
  contactRateLimit?: ContactRateLimit;
}

/** Crea la app de Express sin levantar el servidor (así se puede testear con Supertest). */
export function createApp({ checkDb, corsOrigins, db, contactRateLimit }: AppDeps): Express {
  const app = express();

  app.disable("x-powered-by");
  // Detrás del proxy de Render / Vercel: necesario para conocer la IP real (rate limit)
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/health", healthRouter(checkDb));

  if (db) {
    app.use("/api", publicRouter(db));
    app.use("/api/contact", contactRouter(db, contactRateLimit));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
