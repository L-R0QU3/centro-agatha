/**
 * Contratos del panel de administración (/api/admin/*).
 * La API valida la entrada con estos esquemas y la web los usa para parsear las respuestas.
 */
import { z } from "zod";
import {
  AGE_GROUPS,
  APPOINTMENT_STATUSES,
  type AppointmentStatus,
  FOR_WHOM,
  MODALITIES,
  POST_STATUSES,
  THERAPIST_GENDERS,
} from "./domain";

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

/** Duración de una sesión de administración. */
export const ADMIN_SESSION_HOURS = 8;

/**
 * Retención de datos personales: pasado este plazo, una tarea diaria borra nombre, correo y
 * teléfono de citas terminadas y de mensajes de contacto (se conservan solo datos agregados).
 */
export const RETENTION_DAYS = 180;

/** Avatares ilustrados disponibles. No se suben fotos: así nunca entran fotos de personas reales. */
export const AVATAR_OPTIONS = [
  "/avatars/camila-fuentealba.svg",
  "/avatars/matias-errazuriz.svg",
  "/avatars/daniela-orellana.svg",
  "/avatars/ignacio-barrientos.svg",
  "/avatars/antonia-valdivia.svg",
  "/avatars/felipe-carrasco.svg",
  "/avatars/placeholder.svg",
] as const;

/** Transiciones de estado permitidas desde el panel. */
export const APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled"],
  cancelled: [],
  completed: [],
};

export const canTransition = (from: AppointmentStatus, to: AppointmentStatus) =>
  APPOINTMENT_TRANSITIONS[from].includes(to);

const slugSchema = z
  .string()
  .trim()
  .min(2, "Mínimo 2 caracteres")
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Solo minúsculas, números y guiones");

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Formato HH:MM");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato AAAA-MM-DD");
const bilingual = (min: number, max: number) =>
  z.object({
    es: z.string().trim().min(min, `Mínimo ${min} caracteres`).max(max),
    en: z.string().trim().min(min, `Mínimo ${min} caracteres`).max(max),
  });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------------------------------------------------------------------------
// Autenticación
// ---------------------------------------------------------------------------

export const loginInputSchema = z.object({
  email: z.email("Correo inválido").trim().toLowerCase().max(254),
  password: z.string().min(1, "Ingresa tu contraseña").max(200),
});
export type LoginInput = z.input<typeof loginInputSchema>;

export const adminUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

/** Contraseña de una cuenta nueva: largo antes que reglas de composición (guía NIST). */
export const newPasswordSchema = z
  .string()
  .min(12, "Usa al menos 12 caracteres")
  .max(200, "Máximo 200 caracteres");

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------

export const adminAppointmentSchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: z.enum(APPOINTMENT_STATUSES),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  modality: z.enum(MODALITIES),
  therapist: z.object({ id: z.string(), slug: z.string(), fullName: z.string() }),
  patientName: z.string(),
  patientEmail: z.string(),
  patientPhone: z.string(),
  forWhom: z.enum(FOR_WHOM),
  reasonTopic: z.object({ slug: z.string(), nameEs: z.string() }).nullable(),
  cancelReason: z.string().nullable(),
  isDemo: z.boolean(),
  anonymized: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type AdminAppointment = z.infer<typeof adminAppointmentSchema>;

export const dashboardSchema = z.object({
  counts: z.object({
    pendingAppointments: z.number().int(),
    upcomingWeek: z.number().int(),
    unreadMessages: z.number().int(),
    activeTherapists: z.number().int(),
    publishedPosts: z.number().int(),
    draftPosts: z.number().int(),
  }),
  /** Próximas citas pendientes o confirmadas */
  upcoming: z.array(adminAppointmentSchema),
  retentionDays: z.number().int(),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

// ---------------------------------------------------------------------------
// Citas
// ---------------------------------------------------------------------------

export const adminAppointmentsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(APPOINTMENT_STATUSES).optional(),
  therapistId: z.string().max(64).optional(),
  /** "upcoming" (desde hoy) o "past" */
  when: z.enum(["upcoming", "past", "all"]).default("upcoming"),
  q: z.string().trim().max(120).optional(),
});
export type AdminAppointmentsQuery = Partial<z.output<typeof adminAppointmentsQuerySchema>>;

export const appointmentUpdateSchema = z
  .object({
    status: z.enum(["confirmed", "cancelled", "completed"]),
    cancelReason: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.status !== "cancelled" || (v.cancelReason?.length ?? 0) >= 3, {
    path: ["cancelReason"],
    message: "Indica brevemente el motivo de la cancelación",
  });
export type AppointmentUpdate = z.input<typeof appointmentUpdateSchema>;

// ---------------------------------------------------------------------------
// Terapeutas y disponibilidad
// ---------------------------------------------------------------------------

export const availabilityRuleInputSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    startTime: hhmm,
    endTime: hhmm,
    modality: z.enum(MODALITIES).nullable(),
    slotMinutes: z.number().int().min(15).max(180).default(50),
    bufferMinutes: z.number().int().min(0).max(60).default(10),
  })
  .refine((r) => r.startTime < r.endTime, {
    path: ["endTime"],
    message: "La hora de término debe ser posterior al inicio",
  });
export type AvailabilityRuleInput = z.input<typeof availabilityRuleInputSchema>;

/** Reemplaza el horario semanal completo. Los bloques de un mismo día no pueden solaparse. */
export const availabilityInputSchema = z
  .object({ rules: z.array(availabilityRuleInputSchema).max(50) })
  .superRefine(({ rules }, ctx) => {
    rules.forEach((a, i) => {
      rules.slice(i + 1).forEach((b, j) => {
        if (a.weekday === b.weekday && a.startTime < b.endTime && b.startTime < a.endTime) {
          ctx.addIssue({
            code: "custom",
            path: ["rules", i + 1 + j, "startTime"],
            message: "Se solapa con otro bloque del mismo día",
          });
        }
      });
    });
  });
export type AvailabilityInput = z.input<typeof availabilityInputSchema>;

export const exceptionInputSchema = z.object({
  date: isoDate,
  reason: z.string().trim().max(120).optional(),
});
export type ExceptionInput = z.input<typeof exceptionInputSchema>;

export const therapistInputSchema = z.object({
  slug: slugSchema,
  fullName: z.string().trim().min(3, "Mínimo 3 caracteres").max(120),
  title: bilingual(3, 120),
  approach: bilingual(3, 160),
  bio: bilingual(20, 2000),
  gender: z.enum(THERAPIST_GENDERS),
  yearsExperience: z.number().int().min(0).max(60),
  languages: z.array(z.enum(["es", "en"])).min(1, "Elige al menos un idioma"),
  ageGroups: z.array(z.enum(AGE_GROUPS)).min(1, "Elige al menos un grupo"),
  modalities: z.array(z.enum(MODALITIES)).min(1, "Elige al menos una modalidad"),
  offersCouples: z.boolean(),
  isSupervisor: z.boolean(),
  avatarUrl: z.enum(AVATAR_OPTIONS),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(999).default(0),
  topics: z
    .array(z.object({ slug: z.string().max(60), weight: z.number().int().min(1).max(3) }))
    .max(12),
});
export type TherapistInput = z.input<typeof therapistInputSchema>;

export const adminTherapistListItemSchema = z.object({
  id: z.string(),
  slug: z.string(),
  fullName: z.string(),
  titleEs: z.string(),
  avatarUrl: z.string().nullable(),
  isActive: z.boolean(),
  isDemo: z.boolean(),
  modalities: z.array(z.enum(MODALITIES)),
  weeklyBlocks: z.number().int(),
  upcomingAppointments: z.number().int(),
});
export type AdminTherapistListItem = z.infer<typeof adminTherapistListItemSchema>;

export const adminRuleSchema = z.object({
  id: z.string(),
  weekday: z.number().int(),
  startTime: z.string(),
  endTime: z.string(),
  modality: z.enum(MODALITIES).nullable(),
  slotMinutes: z.number().int(),
  bufferMinutes: z.number().int(),
});

export const adminExceptionSchema = z.object({
  id: z.string(),
  date: z.string(),
  reason: z.string().nullable(),
});
export type AdminException = z.infer<typeof adminExceptionSchema>;

export const adminTherapistSchema = z.object({
  id: z.string(),
  isDemo: z.boolean(),
  data: therapistInputSchema,
  rules: z.array(adminRuleSchema),
  exceptions: z.array(adminExceptionSchema),
});
export type AdminTherapist = z.infer<typeof adminTherapistSchema>;

// ---------------------------------------------------------------------------
// Blog
// ---------------------------------------------------------------------------

export const postInputSchema = z.object({
  slug: slugSchema,
  title: z.string().trim().min(5, "Mínimo 5 caracteres").max(160),
  excerpt: z.string().trim().min(20, "Mínimo 20 caracteres").max(300),
  contentMd: z.string().trim().min(50, "Mínimo 50 caracteres").max(40_000),
  categorySlug: z.string().max(60).nullable(),
  authorTherapistId: z.string().max(64).nullable(),
  status: z.enum(POST_STATUSES),
});
export type PostInput = z.input<typeof postInputSchema>;

export const adminPostListItemSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  status: z.enum(POST_STATUSES),
  category: z.string().nullable(),
  author: z.string().nullable(),
  publishedAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime(),
  isDemo: z.boolean(),
});
export type AdminPostListItem = z.infer<typeof adminPostListItemSchema>;

export const adminPostSchema = z.object({
  id: z.string(),
  isDemo: z.boolean(),
  publishedAt: z.iso.datetime().nullable(),
  readingMinutes: z.number().int(),
  data: postInputSchema,
});
export type AdminPost = z.infer<typeof adminPostSchema>;

export const categoryInputSchema = z.object({
  slug: slugSchema,
  nameEs: z.string().trim().min(2).max(60),
  nameEn: z.string().trim().min(2).max(60),
});
export type CategoryInput = z.input<typeof categoryInputSchema>;

export const adminCategorySchema = categoryInputSchema.extend({
  id: z.string(),
  postCount: z.number().int(),
});
export type AdminCategory = z.infer<typeof adminCategorySchema>;

/** Minutos de lectura estimados (≈200 palabras por minuto). */
export function readingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

// ---------------------------------------------------------------------------
// Mensajes de contacto
// ---------------------------------------------------------------------------

export const adminMessagesQuerySchema = paginationQuerySchema.extend({
  box: z.enum(["inbox", "archived"]).default("inbox"),
});
export type AdminMessagesQuery = Partial<z.output<typeof adminMessagesQuerySchema>>;

export const adminMessageSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  message: z.string(),
  createdAt: z.iso.datetime(),
  read: z.boolean(),
  archived: z.boolean(),
  anonymized: z.boolean(),
});
export type AdminMessage = z.infer<typeof adminMessageSchema>;

export const messageUpdateSchema = z
  .object({ read: z.boolean().optional(), archived: z.boolean().optional() })
  .refine((v) => v.read !== undefined || v.archived !== undefined, "Nada que actualizar");
export type MessageUpdate = z.input<typeof messageUpdateSchema>;
