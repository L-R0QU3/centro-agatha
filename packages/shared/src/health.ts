import { z } from "zod";

/** Respuesta de GET /api/health. La comparten la API (la genera) y la web (la valida). */
export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.literal("centro-agatha-api"),
  version: z.string(),
  db: z.enum(["up", "down"]),
  uptimeSeconds: z.number().nonnegative(),
  timestamp: z.iso.datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
