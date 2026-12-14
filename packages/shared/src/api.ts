/**
 * Contratos de la API pública. La API construye sus respuestas con estos tipos,
 * los tests las validan con estos esquemas y la web los usará para parsear lo que recibe.
 */
import { z } from "zod";
import { AGE_GROUPS, MODALITIES, THERAPIST_GENDERS } from "./domain";

const hhmm = z.string().regex(/^\d{2}:\d{2}$/);

// ---------------------------------------------------------------------------
// Temas
// ---------------------------------------------------------------------------

export const topicSchema = z.object({
  slug: z.string(),
  nameEs: z.string(),
  nameEn: z.string(),
});
export type Topic = z.infer<typeof topicSchema>;

export const therapistTopicSchema = topicSchema.extend({
  weight: z.number().int().min(1).max(3),
});
export type TherapistTopic = z.infer<typeof therapistTopicSchema>;

// ---------------------------------------------------------------------------
// Terapeutas
// ---------------------------------------------------------------------------

export const therapistSummarySchema = z.object({
  slug: z.string(),
  fullName: z.string(),
  title: z.object({ es: z.string(), en: z.string() }),
  gender: z.enum(THERAPIST_GENDERS),
  approach: z.object({ es: z.string(), en: z.string() }),
  bio: z.object({ es: z.string(), en: z.string() }),
  yearsExperience: z.number().int(),
  languages: z.array(z.string()),
  ageGroups: z.array(z.enum(AGE_GROUPS)),
  modalities: z.array(z.enum(MODALITIES)),
  offersCouples: z.boolean(),
  isSupervisor: z.boolean(),
  avatarUrl: z.string().nullable(),
  isDemo: z.boolean(),
  /** Ordenados de más a menos central en su práctica */
  topics: z.array(therapistTopicSchema),
});
export type TherapistSummary = z.infer<typeof therapistSummarySchema>;

export const weeklyAvailabilitySchema = z.object({
  weekday: z.number().int().min(0).max(6),
  start: hhmm,
  end: hhmm,
  modality: z.enum(MODALITIES).nullable(),
});
export type WeeklyAvailability = z.infer<typeof weeklyAvailabilitySchema>;

export const therapistDetailSchema = therapistSummarySchema.extend({
  /** Horario semanal de referencia (los bloques libres reales se calculan en la fase 5) */
  weeklyAvailability: z.array(weeklyAvailabilitySchema),
});
export type TherapistDetail = z.infer<typeof therapistDetailSchema>;

export const therapistFiltersSchema = z.object({
  ageGroup: z.enum(AGE_GROUPS).optional(),
  modality: z.enum(MODALITIES).optional(),
  topic: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(60)
    .optional(),
});
export type TherapistFilters = z.infer<typeof therapistFiltersSchema>;

// ---------------------------------------------------------------------------
// Blog
// ---------------------------------------------------------------------------

export const blogCategorySchema = z.object({
  slug: z.string(),
  nameEs: z.string(),
  nameEn: z.string(),
  postCount: z.number().int().nonnegative(),
});
export type BlogCategory = z.infer<typeof blogCategorySchema>;

export const blogPostSummarySchema = z.object({
  slug: z.string(),
  title: z.string(),
  excerpt: z.string(),
  coverUrl: z.string().nullable(),
  readingMinutes: z.number().int(),
  publishedAt: z.iso.datetime(),
  isDemo: z.boolean(),
  category: z.object({ slug: z.string(), nameEs: z.string(), nameEn: z.string() }).nullable(),
  author: z.object({ slug: z.string(), fullName: z.string() }).nullable(),
});
export type BlogPostSummary = z.infer<typeof blogPostSummarySchema>;

export const blogPostSchema = blogPostSummarySchema.extend({
  contentMd: z.string(),
});
export type BlogPost = z.infer<typeof blogPostSchema>;

export const blogListQuerySchema = z.object({
  category: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(60)
    .optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(24).default(9),
});
export type BlogListQuery = z.infer<typeof blogListQuerySchema>;

export function paginatedSchema<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  });
}
export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

// ---------------------------------------------------------------------------
// Testimonios
// ---------------------------------------------------------------------------

export const testimonialSchema = z.object({
  text: z.string(),
  authorAlias: z.string(),
  isDemo: z.boolean(),
});
export type Testimonial = z.infer<typeof testimonialSchema>;

// ---------------------------------------------------------------------------
// Centro
// ---------------------------------------------------------------------------

export const centerInfoResponseSchema = z.object({
  name: z.string(),
  tagline: z.object({ es: z.string(), en: z.string() }),
  address: z.string(),
  email: z.string(),
  whatsapp: z.string(),
  whatsappDisplay: z.string(),
  timezone: z.string(),
  hours: z.array(z.object({ weekday: z.number().int().min(0).max(6), opens: hhmm, closes: hhmm })),
  privacyPolicyVersion: z.string(),
  disclaimer: z.object({ es: z.string(), en: z.string() }),
});
export type CenterInfoResponse = z.infer<typeof centerInfoResponseSchema>;

// ---------------------------------------------------------------------------
// Contacto
// ---------------------------------------------------------------------------

/** Teléfono: dígitos, espacios, guiones y un + inicial; entre 8 y 15 dígitos. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[\d\s-]+$/, "Teléfono inválido")
  .transform((value) => value.replace(/[\s-]/g, ""))
  .refine((value) => {
    const digits = value.replace(/^\+/, "");
    return digits.length >= 8 && digits.length <= 15;
  }, "Teléfono inválido");

export const contactInputSchema = z.object({
  name: z.string().trim().min(2, "Ingresa tu nombre").max(120),
  email: z.email("Correo inválido").trim().toLowerCase().max(254),
  phone: z
    .union([phoneSchema, z.literal("")])
    .optional()
    .transform((value) => (value ? value : undefined)),
  message: z.string().trim().min(10, "Cuéntanos un poco más (mínimo 10 caracteres)").max(2000),
  /** Debe ser true: aceptación explícita del aviso de privacidad */
  consent: z.literal(true, { error: "Debes aceptar el aviso de privacidad" }),
  /** Campo trampa anti-bots: invisible para personas, debe llegar vacío */
  website: z.string().max(200).optional(),
});
export type ContactInput = z.input<typeof contactInputSchema>;
export type ContactData = z.output<typeof contactInputSchema>;

// ---------------------------------------------------------------------------
// Errores
// ---------------------------------------------------------------------------

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
