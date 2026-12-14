import {
  ACTIVE_APPOINTMENT_STATUSES,
  AGE_GROUPS,
  APPOINTMENT_STATUSES,
  FOR_WHOM,
  MODALITIES,
  POST_STATUSES,
  THERAPIST_GENDERS,
} from "@centro-agatha/shared";
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const ageGroupEnum = pgEnum("age_group", AGE_GROUPS);
export const modalityEnum = pgEnum("modality", MODALITIES);
export const therapistGenderEnum = pgEnum("therapist_gender", THERAPIST_GENDERS);
export const appointmentStatusEnum = pgEnum("appointment_status", APPOINTMENT_STATUSES);
export const forWhomEnum = pgEnum("for_whom", FOR_WHOM);
export const postStatusEnum = pgEnum("post_status", POST_STATUSES);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// ---------------------------------------------------------------------------
// Administración
// ---------------------------------------------------------------------------

export const admins = pgTable("admins", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
});

// ---------------------------------------------------------------------------
// Terapeutas y temas
// ---------------------------------------------------------------------------

export const therapists = pgTable(
  "therapists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    titleEs: varchar("title_es", { length: 120 }).notNull(),
    titleEn: varchar("title_en", { length: 120 }).notNull(),
    gender: therapistGenderEnum("gender").notNull(),
    approachEs: varchar("approach_es", { length: 160 }).notNull(),
    approachEn: varchar("approach_en", { length: 160 }).notNull(),
    bioEs: text("bio_es").notNull(),
    bioEn: text("bio_en").notNull(),
    yearsExperience: smallint("years_experience").notNull(),
    languages: text("languages")
      .array()
      .notNull()
      .default(sql`ARRAY['es']::text[]`),
    ageGroups: ageGroupEnum("age_groups").array().notNull(),
    modalities: modalityEnum("modalities").array().notNull(),
    offersCouples: boolean("offers_couples").notNull().default(false),
    isSupervisor: boolean("is_supervisor").notNull().default(false),
    avatarUrl: text("avatar_url"),
    isActive: boolean("is_active").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check("therapists_years_experience_check", sql`${t.yearsExperience} BETWEEN 0 AND 60`),
    check("therapists_age_groups_not_empty", sql`cardinality(${t.ageGroups}) > 0`),
    check("therapists_modalities_not_empty", sql`cardinality(${t.modalities}) > 0`),
  ],
);

/** Motivos generales de consulta (no diagnósticos): ansiedad, duelo, pareja… */
export const topics = pgTable("topics", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 60 }).notNull().unique(),
  nameEs: varchar("name_es", { length: 80 }).notNull(),
  nameEn: varchar("name_en", { length: 80 }).notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Qué temas trabaja cada terapeuta. weight 1–3 = qué tan central es en su práctica. */
export const therapistTopics = pgTable(
  "therapist_topics",
  {
    therapistId: uuid("therapist_id")
      .notNull()
      .references(() => therapists.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    weight: smallint("weight").notNull().default(2),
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

/** Bloques semanales recurrentes. weekday: 0 = domingo … 6 = sábado. */
export const availabilityRules = pgTable(
  "availability_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    therapistId: uuid("therapist_id")
      .notNull()
      .references(() => therapists.id, { onDelete: "cascade" }),
    weekday: smallint("weekday").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    /** null = el bloque admite cualquier modalidad que ofrezca el terapeuta */
    modality: modalityEnum("modality"),
    slotMinutes: smallint("slot_minutes").notNull().default(50),
    bufferMinutes: smallint("buffer_minutes").notNull().default(10),
    ...timestamps,
  },
  (t) => [
    check("availability_rules_weekday_check", sql`${t.weekday} BETWEEN 0 AND 6`),
    check("availability_rules_time_order_check", sql`${t.startTime} < ${t.endTime}`),
    check("availability_rules_slot_check", sql`${t.slotMinutes} BETWEEN 15 AND 180`),
    check("availability_rules_buffer_check", sql`${t.bufferMinutes} BETWEEN 0 AND 60`),
    index("availability_rules_therapist_weekday_idx").on(t.therapistId, t.weekday),
  ],
);

/** Días sin atención (vacaciones, feriados, licencias). */
export const availabilityExceptions = pgTable(
  "availability_exceptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    therapistId: uuid("therapist_id")
      .notNull()
      .references(() => therapists.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    reason: varchar("reason", { length: 160 }),
    createdAt: timestamps.createdAt,
  },
  (t) => [uniqueIndex("availability_exceptions_therapist_date_uq").on(t.therapistId, t.date)],
);

// ---------------------------------------------------------------------------
// Citas
// ---------------------------------------------------------------------------

/**
 * Datos mínimos del paciente: nombre, correo, teléfono y, opcionalmente, un motivo general.
 * Nada de diagnósticos ni historia clínica.
 */
export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    therapistId: uuid("therapist_id")
      .notNull()
      .references(() => therapists.id, { onDelete: "restrict" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    modality: modalityEnum("modality").notNull(),
    status: appointmentStatusEnum("status").notNull().default("pending"),
    patientName: varchar("patient_name", { length: 120 }).notNull(),
    patientEmail: varchar("patient_email", { length: 254 }).notNull(),
    patientPhone: varchar("patient_phone", { length: 20 }).notNull(),
    forWhom: forWhomEnum("for_whom").notNull().default("self"),
    reasonTopicId: uuid("reason_topic_id").references(() => topics.id, { onDelete: "set null" }),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    privacyVersion: varchar("privacy_version", { length: 20 }).notNull(),
    cancelReason: varchar("cancel_reason", { length: 300 }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    /** Fecha en que se borraron los datos personales (retención de datos). */
    anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
    isDemo: boolean("is_demo").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    check("appointments_time_order_check", sql`${t.startsAt} < ${t.endsAt}`),
    // Clave contra dobles reservas: un terapeuta no puede tener dos citas activas en el mismo inicio.
    uniqueIndex("appointments_no_double_booking_uq")
      .on(t.therapistId, t.startsAt)
      .where(
        sql`${t.status} IN (${sql.raw(ACTIVE_APPOINTMENT_STATUSES.map((s) => `'${s}'`).join(", "))})`,
      ),
    index("appointments_status_starts_idx").on(t.status, t.startsAt),
    index("appointments_therapist_starts_idx").on(t.therapistId, t.startsAt),
  ],
);

// ---------------------------------------------------------------------------
// Blog y recursos
// ---------------------------------------------------------------------------

export const blogCategories = pgTable("blog_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 60 }).notNull().unique(),
  nameEs: varchar("name_es", { length: 80 }).notNull(),
  nameEn: varchar("name_en", { length: 80 }).notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const blogPosts = pgTable(
  "blog_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    title: varchar("title", { length: 160 }).notNull(),
    excerpt: varchar("excerpt", { length: 300 }).notNull(),
    contentMd: text("content_md").notNull(),
    coverUrl: text("cover_url"),
    categoryId: uuid("category_id").references(() => blogCategories.id, { onDelete: "set null" }),
    authorTherapistId: uuid("author_therapist_id").references(() => therapists.id, {
      onDelete: "set null",
    }),
    readingMinutes: smallint("reading_minutes").notNull().default(3),
    status: postStatusEnum("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    isDemo: boolean("is_demo").notNull().default(true),
    ...timestamps,
  },
  (t) => [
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

export const testimonials = pgTable("testimonials", {
  id: uuid("id").primaryKey().defaultRandom(),
  text: varchar("text", { length: 500 }).notNull(),
  authorAlias: varchar("author_alias", { length: 60 }).notNull(),
  isPublished: boolean("is_published").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamps.createdAt,
});

export const contactMessages = pgTable(
  "contact_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    phone: varchar("phone", { length: 20 }),
    message: varchar("message", { length: 2000 }).notNull(),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    privacyVersion: varchar("privacy_version", { length: 20 }).notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("contact_messages_created_idx").on(t.createdAt)],
);

// ---------------------------------------------------------------------------
// Relaciones (para consultas con db.query.*)
// ---------------------------------------------------------------------------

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
