/**
 * Seed de datos de demostración, generado como SENTENCIAS SQL.
 *
 * Así el mismo seed sirve en tres lugares:
 *  - tests        → se ejecuta sobre un D1 en memoria
 *  - D1 local     → pnpm db:seed          (wrangler d1 execute --local)
 *  - D1 remoto    → pnpm db:seed:remote   (wrangler d1 execute --remote)
 *
 * Es idempotente: borra y vuelve a crear el contenido (terapeutas, temas, agenda, blog,
 * testimonios y citas demo). NO toca admins ni mensajes de contacto.
 * Los IDs son estables y legibles (p. ej. "th-camila-fuentealba").
 */
import {
  addDaysToDate,
  isWithinOpeningHours,
  type Modality,
  PRIVACY_POLICY_VERSION,
  toZonedParts,
  weekdayOfDate,
  zonedTimeToUtc,
} from "@centro-agatha/shared";
import {
  BLOG_CATEGORIES,
  DEMO_APPOINTMENTS,
  POSTS,
  type SeedTherapist,
  TESTIMONIALS,
  THERAPISTS,
  TOPICS,
} from "./seed-data";

const SLOT_MINUTES = 50;
const BUFFER_MINUTES = 10;

// ---------------------------------------------------------------------------
// SQL literal seguro (solo se usa con datos propios del seed, nunca con datos de usuarios)
// ---------------------------------------------------------------------------

type SqlValue = string | number | boolean | null | Date | readonly string[];

export function sqlLiteral(value: SqlValue): string {
  if (value === null) return "NULL";
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`Número inválido en el seed: ${value}`);
    return String(value);
  }
  if (value instanceof Date) return String(value.getTime());
  const text = Array.isArray(value) ? JSON.stringify(value) : (value as string);
  return `'${text.replaceAll("'", "''")}'`;
}

function insert(table: string, rows: Record<string, SqlValue>[]): string[] {
  return rows.map((row) => {
    const columns = Object.keys(row);
    const values = columns.map((c) => sqlLiteral(row[c] as SqlValue));
    return `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")})`;
  });
}

// ---------------------------------------------------------------------------
// Validación de los datos demo
// ---------------------------------------------------------------------------

/** Lanza un error si algún bloque de disponibilidad cae fuera del horario del centro. */
export function validateSeedAvailability(list: SeedTherapist[] = THERAPISTS): void {
  for (const therapist of list) {
    for (const block of therapist.availability) {
      for (const weekday of block.weekdays) {
        if (!isWithinOpeningHours(weekday, block.start, block.end)) {
          throw new Error(
            `Disponibilidad fuera del horario del centro: ${therapist.slug} día ${weekday} ${block.start}-${block.end}`,
          );
        }
      }
      if (block.modality && !therapist.modalities.includes(block.modality)) {
        throw new Error(`${therapist.slug} no ofrece la modalidad ${block.modality}`);
      }
    }
  }
}

/** Primer bloque disponible de un terapeuta para una modalidad, a partir de cierta fecha. */
function nextSlot(therapist: SeedTherapist, modality: Modality, fromDate: string) {
  for (let offset = 0; offset < 14; offset++) {
    const date = addDaysToDate(fromDate, offset);
    const weekday = weekdayOfDate(date);
    const block = therapist.availability.find(
      (b) => b.weekdays.includes(weekday) && (b.modality === null || b.modality === modality),
    );
    if (block) {
      const startsAt = zonedTimeToUtc(date, block.start);
      return { startsAt, endsAt: new Date(startsAt.getTime() + SLOT_MINUTES * 60_000) };
    }
  }
  throw new Error(`Sin bloques para ${therapist.slug} (${modality}) en las próximas 2 semanas`);
}

// ---------------------------------------------------------------------------
// Sentencias
// ---------------------------------------------------------------------------

const therapistId = (slug: string) => `th-${slug}`;
const topicId = (slug: string) => `tp-${slug}`;
const categoryId = (slug: string) => `bc-${slug}`;

export interface SeedSummary {
  topics: number;
  therapists: number;
  availabilityRules: number;
  availabilityExceptions: number;
  blogCategories: number;
  blogPosts: number;
  testimonials: number;
  appointments: number;
}

export function buildSeed(now: Date = new Date()): { statements: string[]; summary: SeedSummary } {
  validateSeedAvailability();

  const knownTherapist = (slug: string) => {
    if (!THERAPISTS.some((t) => t.slug === slug)) throw new Error(`Terapeuta desconocido: ${slug}`);
    return therapistId(slug);
  };
  const knownTopic = (slug: string) => {
    if (!TOPICS.some((t) => t.slug === slug)) throw new Error(`Tema desconocido: ${slug}`);
    return topicId(slug);
  };

  // Borrado en orden inverso de dependencias (admins y contact_messages no se tocan)
  const reset = [
    "DELETE FROM appointments",
    "DELETE FROM availability_exceptions",
    "DELETE FROM availability_rules",
    "DELETE FROM therapist_topics",
    "DELETE FROM blog_posts",
    "DELETE FROM blog_categories",
    "DELETE FROM testimonials",
    "DELETE FROM therapists",
    "DELETE FROM topics",
  ];

  const topicRows = TOPICS.map((t, i) => ({
    id: topicId(t.slug),
    slug: t.slug,
    name_es: t.nameEs,
    name_en: t.nameEn,
    sort_order: i,
  }));

  const therapistRows = THERAPISTS.map((t, i) => ({
    id: therapistId(t.slug),
    slug: t.slug,
    full_name: t.fullName,
    title_es: t.title.es,
    title_en: t.title.en,
    gender: t.gender,
    approach_es: t.approach.es,
    approach_en: t.approach.en,
    bio_es: t.bioEs,
    bio_en: t.bioEn,
    years_experience: t.yearsExperience,
    languages: t.languages,
    age_groups: t.ageGroups,
    modalities: t.modalities,
    offers_couples: t.offersCouples,
    is_supervisor: t.isSupervisor,
    avatar_url: `/avatars/${t.slug}.svg`,
    is_active: true,
    is_demo: true,
    sort_order: i,
  }));

  const therapistTopicRows = THERAPISTS.flatMap((t) =>
    Object.entries(t.topics).map(([slug, weight]) => ({
      therapist_id: therapistId(t.slug),
      topic_id: knownTopic(slug),
      weight,
    })),
  );

  const ruleRows = THERAPISTS.flatMap((t) =>
    t.availability.flatMap((block, b) =>
      block.weekdays.map((weekday) => ({
        id: `ar-${t.slug}-${b}-${weekday}`,
        therapist_id: therapistId(t.slug),
        weekday,
        start_time: block.start,
        end_time: block.end,
        modality: block.modality,
        slot_minutes: SLOT_MINUTES,
        buffer_minutes: BUFFER_MINUTES,
      })),
    ),
  );

  // Una excepción de ejemplo: vacaciones de un terapeuta dentro de dos semanas
  const today = toZonedParts(now).date;
  const exceptionRows = [
    {
      id: "ae-ignacio-vacaciones",
      therapist_id: knownTherapist("ignacio-barrientos"),
      date: addDaysToDate(today, 14),
      reason: "Vacaciones (demo)",
    },
  ];

  const categoryRows = BLOG_CATEGORIES.map((c, i) => ({
    id: categoryId(c.slug),
    slug: c.slug,
    name_es: c.nameEs,
    name_en: c.nameEn,
    sort_order: i,
  }));

  const postRows = POSTS.map((p) => ({
    id: `bp-${p.slug}`,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    content_md: p.contentMd,
    category_id: categoryId(p.category),
    author_therapist_id: knownTherapist(p.authorSlug),
    reading_minutes: p.readingMinutes,
    status: "published",
    published_at: new Date(now.getTime() - p.publishedDaysAgo * 86_400_000),
    is_demo: true,
  }));

  const testimonialRows = TESTIMONIALS.map((t, i) => ({
    id: `ts-${i + 1}`,
    text: t.text,
    author_alias: t.authorAlias,
    is_published: true,
    is_demo: true,
    sort_order: i,
  }));

  // Citas de ejemplo (desde pasado mañana, para que siempre estén en el futuro)
  const fromDate = addDaysToDate(today, 2);
  const appointmentRows = DEMO_APPOINTMENTS.map((a, i) => {
    const therapist = THERAPISTS.find((t) => t.slug === a.therapistSlug);
    if (!therapist) throw new Error(`Terapeuta desconocido: ${a.therapistSlug}`);
    const slot = nextSlot(therapist, a.modality, fromDate);
    return {
      id: `ap-demo-${i + 1}`,
      therapist_id: therapistId(a.therapistSlug),
      starts_at: slot.startsAt,
      ends_at: slot.endsAt,
      modality: a.modality,
      status: a.status,
      patient_name: a.patientName,
      patient_email: a.patientEmail,
      patient_phone: a.patientPhone,
      for_whom: a.forWhom,
      reason_topic_id: a.reasonTopicSlug ? knownTopic(a.reasonTopicSlug) : null,
      consent_at: now,
      privacy_version: PRIVACY_POLICY_VERSION,
      confirmed_at: a.status === "confirmed" ? now : null,
      is_demo: true,
    };
  });

  const statements = [
    ...reset,
    ...insert("topics", topicRows),
    ...insert("therapists", therapistRows),
    ...insert("therapist_topics", therapistTopicRows),
    ...insert("availability_rules", ruleRows),
    ...insert("availability_exceptions", exceptionRows),
    ...insert("blog_categories", categoryRows),
    ...insert("blog_posts", postRows),
    ...insert("testimonials", testimonialRows),
    ...insert("appointments", appointmentRows),
  ];

  return {
    statements,
    summary: {
      topics: topicRows.length,
      therapists: therapistRows.length,
      availabilityRules: ruleRows.length,
      availabilityExceptions: exceptionRows.length,
      blogCategories: categoryRows.length,
      blogPosts: postRows.length,
      testimonials: testimonialRows.length,
      appointments: appointmentRows.length,
    },
  };
}

/** Ejecuta el seed sobre un binding D1 en un solo batch (atómico: todo o nada). */
export async function seedD1(db: D1Database, now: Date = new Date()): Promise<SeedSummary> {
  const { statements, summary } = buildSeed(now);
  await db.batch(statements.map((statement) => db.prepare(statement)));
  return summary;
}
