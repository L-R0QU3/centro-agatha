/**
 * Esquema de la base de datos (Cloudflare D1 = SQLite) con Drizzle ORM.
 *
 * Diferencias con PostgreSQL y cómo se resuelven:
 * - Enums        → columnas TEXT con restricción CHECK.
 * - Arreglos     → TEXT con JSON (se consultan con json_each).
 * - timestamptz  → INTEGER con milisegundos UTC (mode "timestamp_ms").
 * - Booleanos    → INTEGER 0/1 (mode "boolean").
 * - UUID         → TEXT generado con crypto.randomUUID().
 * - Exclusión anti-solapamiento → triggers (migración 0001).
 * - Elementos de arreglos JSON contra enums → triggers (migración 0002).
 */
import {
  ACTIVE_APPOINTMENT_STATUSES,
  APPOINTMENT_STATUSES,
  FOR_WHOM,
  type AgeGroup,
  type Modality,
  MODALITIES,
  POST_STATUSES,
  THERAPIST_GENDERS,
} from "@centro-agatha/shared";
import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

/** UUID: Drizzle lo genera con crypto.randomUUID(); la BD tiene un respaldo para SQL directo. */
const id = () =>
  text("id")
    .primaryKey()
    .default(sql`(lower(hex(randomblob(16))))`)
    .$defaultFn(() => crypto.randomUUID());

const nowMs = sql`(cast(unixepoch('subsec') * 1000 as integer))`;

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(nowMs),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(nowMs)
    .$onUpdate(() => new Date()),
};

/** Lista SQL de valores literales para un CHECK: ('a', 'b', 'c') */
const inList = (values: readonly string[]) =>
  sql.raw(`(${values.map((v) => `'${v}'`).join(", ")})`);

/** CHECK: la columna solo admite los valores del enum compartido. */
const oneOf = (column: unknown, values: readonly string[]) => sql`${column} IN ${inList(values)}`;

/**
 * CHECK: arreglo JSON no vacío. SQLite no admite subconsultas en un CHECK, así que la validación
 * de cada elemento contra el enum la hacen triggers (migración 0002).
 */
const nonEmptyJsonArray = (column: unknown) =>
  sql`json_valid(${column}) AND json_type(${column}) = 'array' AND json_array_length(${column}) > 0`;

// ---------------------------------------------------------------------------
// Administración
// ---------------------------------------------------------------------------

export const admins = sqliteTable("admins", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  lastLoginAt: integer("last_login_at", { mode: "timestamp_ms" }),
  ...timestamps,
});

/**
 * Sesiones del panel. El navegador guarda un token aleatorio en una cookie HttpOnly;
 * aquí solo se guarda su hash SHA-256, así un respaldo de la BD no permite iniciar sesión.
 */
export const adminSessions = sqliteTable(
  "admin_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    adminId: text("admin_id")
      .notNull()
      .references(() => admins.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("admin_sessions_admin_idx").on(t.adminId),
    index("admin_sessions_expires_idx").on(t.expiresAt),
  ],
);

// ---------------------------------------------------------------------------
// Terapeutas y temas
// ---------------------------------------------------------------------------

export const therapists = sqliteTable(
  "therapists",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    fullName: text("full_name").notNull(),
    titleEs: text("title_es").notNull(),
    titleEn: text("title_en").notNull(),
    gender: text("gender", { enum: THERAPIST_GENDERS }).notNull(),
    approachEs: text("approach_es").notNull(),
    approachEn: text("approach_en").notNull(),
    bioEs: text("bio_es").notNull(),
    bioEn: text("bio_en").notNull(),
    yearsExperience: integer("years_experience").notNull(),
    languages: text("languages", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'["es"]'`),
    ageGroups: text("age_groups", { mode: "json" }).$type<AgeGroup[]>().notNull(),
    modalities: text("modalities", { mode: "json" }).$type<Modality[]>().notNull(),
    offersCouples: integer("offers_couples", { mode: "boolean" }).notNull().default(false),
    isSupervisor: integer("is_supervisor", { mode: "boolean" }).notNull().default(false),
    avatarUrl: text("avatar_url"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check("therapists_gender_check", oneOf(t.gender, THERAPIST_GENDERS)),
    check("therapists_years_experience_check", sql`${t.yearsExperience} BETWEEN 0 AND 60`),
    check("therapists_age_groups_check", nonEmptyJsonArray(t.ageGroups)),
    check("therapists_modalities_check", nonEmptyJsonArray(t.modalities)),
    check("therapists_languages_check", nonEmptyJsonArray(t.languages)),
  ],
);

/** Motivos generales de consulta (no diagnósticos): ansiedad, duelo, pareja… */
export const topics = sqliteTable("topics", {
  id: id(),
  slug: text("slug").notNull().unique(),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Qué temas trabaja cada terapeuta. weight 1–3 = qué tan central es en su práctica. */
export const therapistTopics = sqliteTable(
  "therapist_topics",
  {
    therapistId: text("therapist_id")
      .notNull()
      .references(() => therapists.id, { onDelete: "cascade" }),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    weight: integer("weight").notNull().default(2),
  },
  (t) => [
    primaryKey({ columns: [t.therapistId, t.topicId] }),
    check("therapist_topics_weight_check", sql`${t.weight} BETWEEN 1 AND 3`),
    index("therapist_topics_topic_idx").on(t.topicId),
  ],
);

// ---------------------------------------------------------------------------
// Disponibilidad
// ---------------------------------------------------------------------------

/** Bloques semanales recurrentes. weekday: 0 = domingo … 6 = sábado. Horas "HH:MM". */
export const availabilityRules = sqliteTable(
  "availability_rules",
  {
    id: id(),
    therapistId: text("therapist_id")
      .notNull()
      .references(() => therapists.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    /** null = el bloque admite cualquier modalidad que ofrezca el terapeuta */
    modality: text("modality", { enum: MODALITIES }),
    slotMinutes: integer("slot_minutes").notNull().default(50),
    bufferMinutes: integer("buffer_minutes").notNull().default(10),
    ...timestamps,
  },
  (t) => [
    check("availability_rules_weekday_check", sql`${t.weekday} BETWEEN 0 AND 6`),
    check(
      "availability_rules_time_format_check",
      sql`${t.startTime} GLOB '[0-2][0-9]:[0-5][0-9]' AND ${t.endTime} GLOB '[0-2][0-9]:[0-5][0-9]'`,
    ),
    // "HH:MM" con ceros a la izquierda se ordena bien como texto
    check("availability_rules_time_order_check", sql`${t.startTime} < ${t.endTime}`),
    check(
      "availability_rules_modality_check",
      sql`${t.modality} IS NULL OR ${t.modality} IN ${inList(MODALITIES)}`,
    ),
    check("availability_rules_slot_check", sql`${t.slotMinutes} BETWEEN 15 AND 180`),
    check("availability_rules_buffer_check", sql`${t.bufferMinutes} BETWEEN 0 AND 60`),
    index("availability_rules_therapist_weekday_idx").on(t.therapistId, t.weekday),
  ],
);

/** Días sin atención (vacaciones, feriados, licencias). date = "YYYY-MM-DD". */
export const availabilityExceptions = sqliteTable(
  "availability_exceptions",
  {
    id: id(),
    therapistId: text("therapist_id")
      .notNull()
      .references(() => therapists.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    reason: text("reason"),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    check(
      "availability_exceptions_date_check",
      sql`${t.date} GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'`,
    ),
    uniqueIndex("availability_exceptions_therapist_date_uq").on(t.therapistId, t.date),
  ],
);

// ---------------------------------------------------------------------------
// Citas
// ---------------------------------------------------------------------------

/**
 * Datos mínimos del paciente: nombre, correo, teléfono y, opcionalmente, un motivo general.
 * Nada de diagnósticos ni historia clínica.
 */
export const appointments = sqliteTable(
  "appointments",
  {
    id: id(),
    therapistId: text("therapist_id")
      .notNull()
      .references(() => therapists.id, { onDelete: "restrict" }),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }).notNull(),
    modality: text("modality", { enum: MODALITIES }).notNull(),
    status: text("status", { enum: APPOINTMENT_STATUSES }).notNull().default("pending"),
    patientName: text("patient_name").notNull(),
    patientEmail: text("patient_email").notNull(),
    patientPhone: text("patient_phone").notNull(),
    forWhom: text("for_whom", { enum: FOR_WHOM }).notNull().default("self"),
    reasonTopicId: text("reason_topic_id").references(() => topics.id, { onDelete: "set null" }),
    consentAt: integer("consent_at", { mode: "timestamp_ms" }).notNull(),
    privacyVersion: text("privacy_version").notNull(),
    cancelReason: text("cancel_reason"),
    confirmedAt: integer("confirmed_at", { mode: "timestamp_ms" }),
    cancelledAt: integer("cancelled_at", { mode: "timestamp_ms" }),
    /** Fecha en que se borraron los datos personales (retención de datos). */
    anonymizedAt: integer("anonymized_at", { mode: "timestamp_ms" }),
    isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
    ...timestamps,
  },
  (t) => [
    check("appointments_time_order_check", sql`${t.startsAt} < ${t.endsAt}`),
    check("appointments_modality_check", oneOf(t.modality, MODALITIES)),
    check("appointments_status_check", oneOf(t.status, APPOINTMENT_STATUSES)),
    check("appointments_for_whom_check", oneOf(t.forWhom, FOR_WHOM)),
    // Clave contra dobles reservas: un terapeuta no puede tener dos citas activas con el mismo inicio.
    // (Los solapamientos parciales los bloquean los triggers de la migración 0001.)
    uniqueIndex("appointments_no_double_booking_uq")
      .on(t.therapistId, t.startsAt)
      .where(sql`${t.status} IN ${inList(ACTIVE_APPOINTMENT_STATUSES)}`),
    index("appointments_status_starts_idx").on(t.status, t.startsAt),
    index("appointments_therapist_starts_idx").on(t.therapistId, t.startsAt),
  ],
);

// ---------------------------------------------------------------------------
// Blog y recursos
// ---------------------------------------------------------------------------

export const blogCategories = sqliteTable("blog_categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const blogPosts = sqliteTable(
  "blog_posts",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull(),
    contentMd: text("content_md").notNull(),
    coverUrl: text("cover_url"),
    categoryId: text("category_id").references(() => blogCategories.id, { onDelete: "set null" }),
    authorTherapistId: text("author_therapist_id").references(() => therapists.id, {
      onDelete: "set null",
    }),
    readingMinutes: integer("reading_minutes").notNull().default(3),
    status: text("status", { enum: POST_STATUSES }).notNull().default("draft"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check("blog_posts_status_check", oneOf(t.status, POST_STATUSES)),
    check(
      "blog_posts_published_at_check",
      sql`${t.status} <> 'published' OR ${t.publishedAt} IS NOT NULL`,
    ),
    index("blog_posts_status_published_idx").on(t.status, t.publishedAt),
  ],
);

// ---------------------------------------------------------------------------
// Testimonios y contacto
// ---------------------------------------------------------------------------

export const testimonials = sqliteTable("testimonials", {
  id: id(),
  text: text("text").notNull(),
  authorAlias: text("author_alias").notNull(),
  isPublished: integer("is_published", { mode: "boolean" }).notNull().default(true),
  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamps.createdAt,
});

export const contactMessages = sqliteTable(
  "contact_messages",
  {
    id: id(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    message: text("message").notNull(),
    consentAt: integer("consent_at", { mode: "timestamp_ms" }).notNull(),
    privacyVersion: text("privacy_version").notNull(),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
    anonymizedAt: integer("anonymized_at", { mode: "timestamp_ms" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("contact_messages_created_idx").on(t.createdAt)],
);

// ---------------------------------------------------------------------------
// Relaciones (para consultas con db.query.*)
// ---------------------------------------------------------------------------

export const adminSessionsRelations = relations(adminSessions, ({ one }) => ({
  admin: one(admins, { fields: [adminSessions.adminId], references: [admins.id] }),
}));

export const therapistsRelations = relations(therapists, ({ many }) => ({
  topics: many(therapistTopics),
  availabilityRules: many(availabilityRules),
  availabilityExceptions: many(availabilityExceptions),
  appointments: many(appointments),
}));

export const topicsRelations = relations(topics, ({ many }) => ({
  therapists: many(therapistTopics),
}));

export const therapistTopicsRelations = relations(therapistTopics, ({ one }) => ({
  therapist: one(therapists, {
    fields: [therapistTopics.therapistId],
    references: [therapists.id],
  }),
  topic: one(topics, { fields: [therapistTopics.topicId], references: [topics.id] }),
}));

export const availabilityRulesRelations = relations(availabilityRules, ({ one }) => ({
  therapist: one(therapists, {
    fields: [availabilityRules.therapistId],
    references: [therapists.id],
  }),
}));

export const availabilityExceptionsRelations = relations(availabilityExceptions, ({ one }) => ({
  therapist: one(therapists, {
    fields: [availabilityExceptions.therapistId],
    references: [therapists.id],
  }),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  therapist: one(therapists, { fields: [appointments.therapistId], references: [therapists.id] }),
  reasonTopic: one(topics, { fields: [appointments.reasonTopicId], references: [topics.id] }),
}));

export const blogCategoriesRelations = relations(blogCategories, ({ many }) => ({
  posts: many(blogPosts),
}));

export const blogPostsRelations = relations(blogPosts, ({ one }) => ({
  category: one(blogCategories, {
    fields: [blogPosts.categoryId],
    references: [blogCategories.id],
  }),
  author: one(therapists, { fields: [blogPosts.authorTherapistId], references: [therapists.id] }),
}));
