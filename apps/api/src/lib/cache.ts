import type { RequestHandler } from "express";

/** Cabecera Cache-Control para respuestas públicas que cambian poco (terapeutas, blog…). */
export function publicCache(maxAgeSeconds: number): RequestHandler {
  return (_req, res, next) => {
    res.set("Cache-Control", `public, max-age=${maxAgeSeconds}, stale-while-revalidate=60`);
    next();
  };
}

/** Para respuestas que nunca deben guardarse en caché (formularios, datos personales). */
export const noStore: RequestHandler = (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};
