import {
  apiErrorSchema,
  type AppointmentInput,
  appointmentResponseSchema,
  type AppointmentResponse,
  type BlogCategory,
  blogCategorySchema,
  type BlogListQuery,
  type BlogPost,
  blogPostSchema,
  blogPostSummarySchema,
  type BlogPostSummary,
  centerInfoResponseSchema,
  type CenterInfoResponse,
  type ContactInput,
  type MatchInput,
  matchResponseSchema,
  type MatchResponse,
  type Modality,
  type Paginated,
  paginatedSchema,
  slotsResponseSchema,
  type SlotsResponse,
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

/** Base de la API: vacía = mismo origen (el Worker sirve la web y /api en el mismo dominio). */
const API_BASE = import.meta.env.VITE_API_URL ?? "";

export interface FieldError {
  path: string;
  message: string;
}

/** Error de la API con su código HTTP y, si aplica, el detalle por campo. */
export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "ERROR",
    public readonly details: FieldError[] = [],
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

/** Petición a la API validando la respuesta con un contrato Zod (204 → null). */
export async function request<T extends z.ZodType>(
  path: string,
  schema: T,
  init: RequestInit = {},
): Promise<z.output<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { Accept: "application/json", ...init.headers },
  });
  const data: unknown = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(data);
    throw new ApiRequestError(
      res.status,
      parsed.success ? parsed.data.error.message : `Error ${res.status}`,
      parsed.success ? parsed.data.error.code : "ERROR",
      parsed.success ? (parsed.data.error.details ?? []) : [],
    );
  }
  return schema.parse(data);
}

/** GET validando la respuesta con el contrato Zod compartido. */
export const getJson = <T extends z.ZodType>(path: string, schema: T, signal?: AbortSignal) =>
  request(path, schema, { signal });

const postJson = <T extends z.ZodType>(path: string, body: unknown, schema: T) =>
  request(path, schema, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export function toQueryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

const okSchema = z.object({ ok: z.literal(true) });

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

  match: (input: MatchInput): Promise<MatchResponse> =>
    postJson("/api/match", input, matchResponseSchema),

  slots: (
    slug: string,
    query: { modality?: Modality; days?: number } = {},
    signal?: AbortSignal,
  ): Promise<SlotsResponse> =>
    getJson(
      `/api/therapists/${encodeURIComponent(slug)}/slots${toQueryString(query)}`,
      slotsResponseSchema,
      signal,
    ),

  createAppointment: (input: AppointmentInput): Promise<AppointmentResponse> =>
    postJson("/api/appointments", input, appointmentResponseSchema),

  blogCategories: (signal?: AbortSignal): Promise<BlogCategory[]> =>
    getJson("/api/blog/categories", z.array(blogCategorySchema), signal),

  blogPosts: (
    query: Partial<BlogListQuery>,
    signal?: AbortSignal,
  ): Promise<Paginated<BlogPostSummary>> =>
    getJson(
      `/api/blog/posts${toQueryString({ ...query })}`,
      paginatedSchema(blogPostSummarySchema),
      signal,
    ),

  blogPost: (slug: string, signal?: AbortSignal): Promise<BlogPost> =>
    getJson(`/api/blog/posts/${encodeURIComponent(slug)}`, blogPostSchema, signal),

  contact: (input: ContactInput) => postJson("/api/contact", input, okSchema),
};
