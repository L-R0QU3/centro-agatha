import { createMiddleware } from "hono/factory";

/** Cabecera Cache-Control para respuestas públicas que cambian poco (terapeutas, blog…). */
export const publicCache = (maxAgeSeconds: number) =>
  createMiddleware(async (c, next) => {
    await next();
    if (c.res.ok) {
      c.header("Cache-Control", `public, max-age=${maxAgeSeconds}, stale-while-revalidate=60`);
    }
  });

/** Para respuestas que nunca deben guardarse en caché (formularios, datos personales). */
export const noStore = createMiddleware(async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});
