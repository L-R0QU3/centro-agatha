import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import { createDb } from "./db/client";
import type { AppEnv } from "./env";
import { errorHandler, notFoundHandler } from "./lib/errors";
import { adminRoutes } from "./routes/admin";
import { bookingRoutes } from "./routes/booking";
import { contactRoutes } from "./routes/contact";
import { healthRoutes } from "./routes/health";
import { publicRoutes } from "./routes/public";

/**
 * API de Centro Agatha (Hono sobre Cloudflare Workers).
 * El Worker sirve la web y esta API en el mismo dominio, así que no hace falta CORS.
 */
export function createApp() {
  const app = new Hono<AppEnv>().basePath("/api");

  app.use(secureHeaders());
  app.use(
    bodyLimit({
      maxSize: 100 * 1024,
      onError: (c) =>
        c.json(
          { error: { code: "PAYLOAD_TOO_LARGE", message: "El cuerpo es demasiado grande" } },
          413,
        ),
    }),
  );
  // Un cliente Drizzle por request, sobre el binding D1
  app.use(async (c, next) => {
    c.set("db", createDb(c.env.DB));
    await next();
  });

  app.route("/health", healthRoutes);
  app.route("/", publicRoutes);
  app.route("/", bookingRoutes);
  app.route("/contact", contactRoutes);
  app.route("/admin", adminRoutes);

  app.notFound(notFoundHandler);
  app.onError(errorHandler);

  return app;
}

export type App = ReturnType<typeof createApp>;
