import { contactInputSchema } from "@centro-agatha/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env";
import { noStore } from "../lib/cache";
import { HttpError } from "../lib/errors";
import { parseInput } from "../lib/validate";
import { createContactMessage } from "../services/content";

/**
 * POST /api/contact — formulario de contacto.
 * - Rate limit por IP con el binding nativo de Workers (5 envíos por minuto).
 * - Campo trampa anti-bots: si llega con contenido, se responde éxito sin guardar nada.
 */
export const contactRoutes = new Hono<AppEnv>().post("/", noStore, async (c) => {
  const limiter = c.env.CONTACT_LIMITER;
  if (limiter) {
    const ip = c.req.header("cf-connecting-ip") ?? "local";
    const { success } = await limiter.limit({ key: `contact:${ip}` });
    if (!success) {
      throw new HttpError(
        429,
        "Has enviado varios mensajes seguidos. Intenta nuevamente en unos minutos.",
        "RATE_LIMITED",
      );
    }
  }

  const data = parseInput(contactInputSchema, await c.req.json());

  if (data.website) return c.json({ ok: true }, 201);

  await createContactMessage(c.var.db, data);
  return c.json({ ok: true }, 201);
});
