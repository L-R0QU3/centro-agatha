import {
  appointmentInputSchema,
  CENTER_TIMEZONE,
  matchInputSchema,
  slotsQuerySchema,
  type SlotsResponse,
} from "@centro-agatha/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { noStore } from "../lib/cache";
import { enforceFormLimit } from "../lib/rate-limit";
import { parseInput } from "../lib/validate";
import { createAppointment, listSlots, runMatch } from "../services/booking";

const slugParams = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, "Slug inválido")
    .max(80),
});

export const bookingRoutes = new Hono<AppEnv>()
  /** POST /api/match — ranking explicable. Las respuestas no se guardan. */
  .post("/match", noStore, async (c) => {
    const input = parseInput(matchInputSchema, await c.req.json());
    return c.json(await runMatch(c.var.db, input));
  })

  /** GET /api/therapists/:slug/slots — bloques libres de los próximos días. */
  .get("/therapists/:slug/slots", noStore, async (c) => {
    const { slug } = parseInput(slugParams, c.req.param());
    const query = parseInput(slotsQuerySchema, c.req.query());
    const body: SlotsResponse = {
      therapistSlug: slug,
      timezone: CENTER_TIMEZONE,
      days: await listSlots(c.var.db, slug, query),
    };
    return c.json(body);
  })

  /** POST /api/appointments — solicitud de hora (queda "pendiente" hasta que el centro confirme). */
  .post("/appointments", noStore, async (c) => {
    await enforceFormLimit(c, "booking");
    const data = parseInput(appointmentInputSchema, await c.req.json());

    // Campo trampa: respuesta de éxito genérica, sin guardar nada
    if (data.website) return c.json({ ok: true }, 201);

    return c.json(await createAppointment(c.var.db, data), 201);
  });
