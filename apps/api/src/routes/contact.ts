import { contactInputSchema } from "@centro-agatha/shared";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import type { Db } from "../db/client";
import { noStore } from "../lib/cache";
import { parseInput } from "../lib/validate";
import { createContactMessage } from "../services/content";

export interface ContactRateLimit {
  windowMs: number;
  limit: number;
}

export const DEFAULT_CONTACT_RATE_LIMIT: ContactRateLimit = {
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 5,
};

/** POST /api/contact — formulario de contacto con rate limit y campo trampa anti-bots. */
export function contactRouter(
  db: Db,
  limits: ContactRateLimit = DEFAULT_CONTACT_RATE_LIMIT,
): Router {
  const router = Router();

  const limiter = rateLimit({
    windowMs: limits.windowMs,
    limit: limits.limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Has enviado varios mensajes seguidos. Intenta nuevamente en unos minutos.",
        },
      });
    },
  });

  router.post("/", noStore, limiter, async (req, res) => {
    const data = parseInput(contactInputSchema, req.body);

    // Campo trampa: las personas no lo ven, los bots lo rellenan.
    // Se responde igual que un éxito para no darle pistas al bot, pero no se guarda nada.
    if (data.website) {
      res.status(201).json({ ok: true });
      return;
    }

    await createContactMessage(db, data);
    res.status(201).json({ ok: true });
  });

  return router;
}
