import {
  apiErrorSchema,
  centerInfoResponseSchema,
  type CenterInfoResponse,
  testimonialSchema,
  type Testimonial,
  therapistDetailSchema,
  type TherapistDetail,
  type TherapistFilters,
  therapistSummarySchema,
  type TherapistSummary,
  topicSchema,
  type Topic,
} from "@centro-agatha/shared";
import { z } from "zod";

/** Base de la API: vacía = mismo origen (proxy de Vite en dev, rewrite de Vercel/nginx en prod). */
const API_BASE = import.meta.env.VITE_API_URL ?? "";

/** Error de la API con su código HTTP (p. ej. 404) para que la UI decida qué mostrar. */
export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "ERROR",
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

/** GET a la API, validando la respuesta con el contrato Zod compartido. */
export async function getJson<T extends z.ZodType>(
  path: string,
  schema: T,
  signal?: AbortSignal,
): Promise<z.output<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  const data: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(data);
    throw new ApiRequestError(
      res.status,
      parsed.success ? parsed.data.error.message : `Error ${res.status}`,
      parsed.success ? parsed.data.error.code : "ERROR",
    );
  }
  return schema.parse(data);
}

function toQueryString(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export const api = {
  center: (signal?: AbortSignal): Promise<CenterInfoResponse> =>
    getJson("/api/center", centerInfoResponseSchema, signal),

  topics: (signal?: AbortSignal): Promise<Topic[]> =>
    getJson("/api/topics", z.array(topicSchema), signal),

  therapists: (filters: TherapistFilters = {}, signal?: AbortSignal): Promise<TherapistSummary[]> =>
    getJson(
      `/api/therapists${toQueryString({ ...filters })}`,
      z.array(therapistSummarySchema),
      signal,
    ),

  therapist: (slug: string, signal?: AbortSignal): Promise<TherapistDetail> =>
    getJson(`/api/therapists/${encodeURIComponent(slug)}`, therapistDetailSchema, signal),

  testimonials: (signal?: AbortSignal): Promise<Testimonial[]> =>
    getJson("/api/testimonials", z.array(testimonialSchema), signal),
};
