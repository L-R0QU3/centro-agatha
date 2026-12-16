import type { Context } from "hono";
import type { AppEnv } from "../env";
import { HttpError } from "./errors";

/**
 * Rate limit de formularios públicos con el binding nativo de Workers (FORM_LIMITER).
 * Cada formulario usa su propia clave por IP, así contacto y reservas no se mezclan.
 */
export async function enforceFormLimit(c: Context<AppEnv>, form: "contact" | "booking" | "login") {
  const limiter = c.env.FORM_LIMITER;
  if (!limiter) return;
  const ip = c.req.header("cf-connecting-ip") ?? "local";
  const { success } = await limiter.limit({ key: `${form}:${ip}` });
  if (!success) {
    throw new HttpError(
      429,
      "Has enviado varias solicitudes seguidas. Intenta nuevamente en unos minutos.",
      "RATE_LIMITED",
    );
  }
}
