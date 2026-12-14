import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import type { DbChecker } from "./lib/db";
import { errorHandler, notFoundHandler } from "./lib/errors";
import { healthRouter } from "./routes/health";

export interface AppDeps {
  checkDb: DbChecker;
  corsOrigins: string[];
}

/** Crea la app de Express sin levantar el servidor (así se puede testear con Supertest). */
export function createApp({ checkDb, corsOrigins }: AppDeps): Express {
  const app = express();

  app.disable("x-powered-by");
  // Detrás del proxy de Render / Vercel: necesario para IPs reales (rate limit en fase 2)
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

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
