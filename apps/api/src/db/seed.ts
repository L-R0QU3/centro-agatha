import {
  addDaysToDate,
  isWithinOpeningHours,
  PRIVACY_POLICY_VERSION,
  toZonedParts,
  weekdayOfDate,
  zonedTimeToUtc,
  type Modality,
} from "@centro-agatha/shared";
import { sql } from "drizzle-orm";
import type { Db } from "./client";
import {
  appointments,
  availabilityExceptions,
  availabilityRules,
  blogCategories,
  blogPosts,
  testimonials,
  therapists,
  therapistTopics,
  topics,
} from "./schema";
import {
  BLOG_CATEGORIES,
  DEMO_APPOINTMENTS,
  POSTS,
  TESTIMONIALS,
  THERAPISTS,
  TOPICS,
  type SeedTherapist,
} from "./seed-data";

const SLOT_MINUTES = 50;
const BUFFER_MINUTES = 10;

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

/**
 * Carga los datos de demostración. Es idempotente: borra y vuelve a crear todo el contenido
 * (terapeutas, temas, agenda, blog, testimonios y citas). NO toca admins ni mensajes de contacto.
 */
export async function seedDatabase(db: Db, now: Date = new Date()): Promise<SeedSummary> {
  validateSeedAvailability();

  return db.transaction(async (tx) => {
    await tx.execute(sql`
      TRUNCATE TABLE
        appointments, availability_exceptions, availability_rules, therapist_topics,
        blog_posts, blog_categories, testimonials, therapists, topics
      CASCADE
    `);

    // Temas
    const topicRows = await tx
      .insert(topics)
      .values(TOPICS.map((t, i) => ({ ...t, sortOrder: i })))
      .returning({ id: topics.id, slug: topics.slug });
    const topicId = new Map(topicRows.map((t) => [t.slug, t.id]));

    // Terapeutas
    const therapistRows = await tx
      .insert(therapists)
      .values(
        THERAPISTS.map((t, i) => ({
          slug: t.slug,
          fullName: t.fullName,
          titleEs: t.title.es,
          titleEn: t.title.en,
          gender: t.gender,
          approachEs: t.approach.es,
          approachEn: t.approach.en,
          bioEs: t.bioEs,
          bioEn: t.bioEn,
          yearsExperience: t.yearsExperience,
          languages: t.languages,
          ageGroups: t.ageGroups,
          modalities: t.modalities,
          offersCouples: t.offersCouples,
          isSupervisor: t.isSupervisor,
          avatarUrl: `/avatars/${t.slug}.svg`,
          isDemo: true,
          sortOrder: i,
        })),
      )
      .returning({ id: therapists.id, slug: therapists.slug });
    const therapistId = new Map(therapistRows.map((t) => [t.slug, t.id]));
    const idOf = (slug: string) => {
      const id = therapistId.get(slug);
      if (!id) throw new Error(`Terapeuta desconocido: ${slug}`);
      return id;
    };

    // Temas por terapeuta
    await tx.insert(therapistTopics).values(
      THERAPISTS.flatMap((t) =>
        Object.entries(t.topics).map(([slug, weight]) => {
          const id = topicId.get(slug);
          if (!id) throw new Error(`Tema desconocido: ${slug}`);
          return { therapistId: idOf(t.slug), topicId: id, weight };
        }),
      ),
    );

    // Disponibilidad semanal
    const ruleValues = THERAPISTS.flatMap((t) =>
      t.availability.flatMap((block) =>
        block.weekdays.map((weekday) => ({
          therapistId: idOf(t.slug),
          weekday,
          startTime: block.start,
          endTime: block.end,
          modality: block.modality,
          slotMinutes: SLOT_MINUTES,
          bufferMinutes: BUFFER_MINUTES,
        })),
      ),
    );
    await tx.insert(availabilityRules).values(ruleValues);

    // Una excepción de ejemplo: vacaciones de un terapeuta dentro de dos semanas
    const today = toZonedParts(now).date;
    const exceptionValues = [
      {
        therapistId: idOf("ignacio-barrientos"),
        date: addDaysToDate(today, 14),
        reason: "Vacaciones (demo)",
      },
    ];
    await tx.insert(availabilityExceptions).values(exceptionValues);

    // Blog
    const categoryRows = await tx
      .insert(blogCategories)
      .values(BLOG_CATEGORIES.map((c, i) => ({ ...c, sortOrder: i })))
      .returning({ id: blogCategories.id, slug: blogCategories.slug });
    const categoryId = new Map(categoryRows.map((c) => [c.slug, c.id]));

    await tx.insert(blogPosts).values(
      POSTS.map((p) => ({
        slug: p.slug,
        title: p.title,
        excerpt: p.excerpt,
        contentMd: p.contentMd,
        categoryId: categoryId.get(p.category) ?? null,
        authorTherapistId: idOf(p.authorSlug),
        readingMinutes: p.readingMinutes,
        status: "published" as const,
        publishedAt: new Date(now.getTime() - p.publishedDaysAgo * 86_400_000),
        isDemo: true,
      })),
    );

    // Testimonios
    await tx
      .insert(testimonials)
      .values(TESTIMONIALS.map((t, i) => ({ ...t, isDemo: true, sortOrder: i })));

    // Citas de ejemplo (a partir de pasado mañana, para que siempre estén en el futuro)
    const fromDate = addDaysToDate(today, 2);
    const appointmentValues = DEMO_APPOINTMENTS.map((a) => {
      const therapist = THERAPISTS.find((t) => t.slug === a.therapistSlug);
      if (!therapist) throw new Error(`Terapeuta desconocido: ${a.therapistSlug}`);
      const slot = nextSlot(therapist, a.modality, fromDate);
      return {
        therapistId: idOf(a.therapistSlug),
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        modality: a.modality,
        status: a.status,
        patientName: a.patientName,
        patientEmail: a.patientEmail,
        patientPhone: a.patientPhone,
        forWhom: a.forWhom,
        reasonTopicId: a.reasonTopicSlug ? (topicId.get(a.reasonTopicSlug) ?? null) : null,
        consentAt: now,
        privacyVersion: PRIVACY_POLICY_VERSION,
        confirmedAt: a.status === "confirmed" ? now : null,
        isDemo: true,
      };
    });
    await tx.insert(appointments).values(appointmentValues);

    return {
      topics: topicRows.length,
      therapists: therapistRows.length,
      availabilityRules: ruleValues.length,
      availabilityExceptions: exceptionValues.length,
      blogCategories: categoryRows.length,
      blogPosts: POSTS.length,
      testimonials: TESTIMONIALS.length,
      appointments: appointmentValues.length,
    };
  });
}
