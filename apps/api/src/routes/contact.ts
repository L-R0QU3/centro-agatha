import { contactInputSchema } from "@centro-agatha/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env";
import { noStore } from "../lib/cache";
import { enforceFormLimit } from "../lib/rate-limit";
import { parseInput } from "../lib/validate";
import { createContactMessage } from "../services/content";

/**
 * POST /api/contact — formulario de contacto.
 * - Rate limit por IP con el binding nativo de Workers (5 envíos por minuto).
 * - Campo trampa anti-bots: si llega con contenido, se responde éxito sin guardar nada.
 */
export const contactRoutes = new Hono<AppEnv>().post("/", noStore, async (c) => {
  await enforceFormLimit(c, "contact");
  const data = parseInput(contactInputSchema, await c.req.json());

  if (data.website) return c.json({ ok: true }, 201);

  await createContactMessage(c.var.db, data);
  return c.json({ ok: true }, 201);
});
