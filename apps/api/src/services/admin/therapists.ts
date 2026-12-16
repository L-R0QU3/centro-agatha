import {
  ACTIVE_APPOINTMENT_STATUSES,
  type AdminException,
  type AdminTherapist,
  type AdminTherapistListItem,
  addDaysToDate,
  AVATAR_OPTIONS,
  type availabilityInputSchema,
  type exceptionInputSchema,
  type therapistInputSchema,
  toZonedParts,
  zonedTimeToUtc,
} from "@centro-agatha/shared";
import { and, asc, count, eq, gte, inArray, lt } from "drizzle-orm";
import type { z } from "zod";
import type { Db } from "../../db/client";
import {
  appointments,
  availabilityExceptions,
  availabilityRules,
  therapists,
  therapistTopics,
  topics,
} from "../../db/schema";
import { HttpError, NotFoundError } from "../../lib/errors";
import { isUniqueViolation, slugTaken } from "./common";

type TherapistData = z.output<typeof therapistInputSchema>;

export async function listAdminTherapists(
  db: Db,
  now = new Date(),
): Promise<AdminTherapistListItem[]> {
  const [rows, blocks, upcoming] = await Promise.all([
    db.query.therapists.findMany({
      orderBy: [asc(therapists.sortOrder), asc(therapists.fullName)],
    }),
    db
      .select({ therapistId: availabilityRules.therapistId, n: count() })
      .from(availabilityRules)
      .groupBy(availabilityRules.therapistId),
    db
      .select({ therapistId: appointments.therapistId, n: count() })
      .from(appointments)
      .where(
        and(
          inArray(appointments.status, [...ACTIVE_APPOINTMENT_STATUSES]),
          gte(appointments.startsAt, now),
        ),
      )
      .groupBy(appointments.therapistId),
  ]);
  const blocksBy = new Map(blocks.map((b) => [b.therapistId, b.n]));
  const upcomingBy = new Map(upcoming.map((u) => [u.therapistId, u.n]));
  return rows.map((t) => ({
    id: t.id,
    slug: t.slug,
    fullName: t.fullName,
    titleEs: t.titleEs,
    avatarUrl: t.avatarUrl,
    isActive: t.isActive,
    isDemo: t.isDemo,
    modalities: t.modalities,
    weeklyBlocks: blocksBy.get(t.id) ?? 0,
    upcomingAppointments: upcomingBy.get(t.id) ?? 0,
  }));
}

export async function getAdminTherapist(
  db: Db,
  id: string,
  now = new Date(),
): Promise<AdminTherapist> {
  const row = await db.query.therapists.findFirst({
    where: eq(therapists.id, id),
    with: {
      topics: { with: { topic: true } },
      availabilityRules: {
        orderBy: [asc(availabilityRules.weekday), asc(availabilityRules.startTime)],
      },
      availabilityExceptions: {
        // Solo excepciones desde hoy: las pasadas ya no afectan la agenda
        where: gte(availabilityExceptions.date, toZonedParts(now).date),
        orderBy: [asc(availabilityExceptions.date)],
      },
    },
  });
  if (!row) throw new NotFoundError("Terapeuta no encontrado");
  return {
    id: row.id,
    isDemo: row.isDemo,
    data: {
      slug: row.slug,
      fullName: row.fullName,
      title: { es: row.titleEs, en: row.titleEn },
      approach: { es: row.approachEs, en: row.approachEn },
      bio: { es: row.bioEs, en: row.bioEn },
      gender: row.gender,
      yearsExperience: row.yearsExperience,
      languages: row.languages as ("es" | "en")[],
      ageGroups: row.ageGroups,
      modalities: row.modalities,
      offersCouples: row.offersCouples,
      isSupervisor: row.isSupervisor,
      // Si el avatar guardado no es una de las ilustraciones permitidas, se muestra el genérico
      avatarUrl: AVATAR_OPTIONS.find((url) => url === row.avatarUrl) ?? "/avatars/placeholder.svg",
      isActive: row.isActive,
      sortOrder: row.sortOrder,
      topics: row.topics
        .map((t) => ({ slug: t.topic.slug, weight: t.weight }))
        .sort((a, b) => b.weight - a.weight),
    },
    rules: row.availabilityRules.map((r) => ({
      id: r.id,
      weekday: r.weekday,
      startTime: r.startTime,
      endTime: r.endTime,
      modality: r.modality,
      slotMinutes: r.slotMinutes,
      bufferMinutes: r.bufferMinutes,
    })),
    exceptions: row.availabilityExceptions.map((e) => ({
      id: e.id,
      date: e.date,
      reason: e.reason,
    })),
  };
}

const columns = (data: TherapistData) => ({
  slug: data.slug,
  fullName: data.fullName,
  titleEs: data.title.es,
  titleEn: data.title.en,
  approachEs: data.approach.es,
  approachEn: data.approach.en,
  bioEs: data.bio.es,
  bioEn: data.bio.en,
  gender: data.gender,
  yearsExperience: data.yearsExperience,
  languages: data.languages,
  ageGroups: data.ageGroups,
  modalities: data.modalities,
  offersCouples: data.offersCouples,
  isSupervisor: data.isSupervisor,
  avatarUrl: data.avatarUrl,
  isActive: data.isActive,
  sortOrder: data.sortOrder,
});

/** Convierte los slugs de temas en filas therapist_topics; rechaza temas inexistentes. */
async function topicRows(db: Db, therapistId: string, data: TherapistData) {
  if (data.topics.length === 0) return [];
  const slugs = [...new Set(data.topics.map((t) => t.slug))];
  const found = await db.select().from(topics).where(inArray(topics.slug, slugs));
  const bySlug = new Map(found.map((t) => [t.slug, t.id]));
  const unknown = slugs.filter((s) => !bySlug.has(s));
  if (unknown.length) {
    throw new HttpError(400, "Hay temas que no existen", "UNKNOWN_TOPIC", [
      { path: "topics", message: `Temas desconocidos: ${unknown.join(", ")}` },
    ]);
  }
  return slugs.map((slug) => ({
    therapistId,
    topicId: bySlug.get(slug)!,
    weight: data.topics.find((t) => t.slug === slug)!.weight,
  }));
}

async function ensureSlugFree(db: Db, slug: string, exceptId?: string) {
  const existing = await db.query.therapists.findFirst({ where: eq(therapists.slug, slug) });
  if (existing && existing.id !== exceptId) throw slugTaken();
}

export async function createTherapist(db: Db, data: TherapistData): Promise<AdminTherapist> {
  await ensureSlugFree(db, data.slug);
  const id = crypto.randomUUID();
  const rows = await topicRows(db, id, data);
  try {
    await db.batch([
      db.insert(therapists).values({ id, ...columns(data), isDemo: false }),
      ...(rows.length ? [db.insert(therapistTopics).values(rows)] : []),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
  return getAdminTherapist(db, id);
}

/** Actualiza el perfil y reemplaza sus temas de forma atómica (un solo batch de D1). */
export async function updateTherapist(
  db: Db,
  id: string,
  data: TherapistData,
): Promise<AdminTherapist> {
  const current = await db.query.therapists.findFirst({ where: eq(therapists.id, id) });
  if (!current) throw new NotFoundError("Terapeuta no encontrado");
  await ensureSlugFree(db, data.slug, id);
  const rows = await topicRows(db, id, data);
  try {
    await db.batch([
      db.update(therapists).set(columns(data)).where(eq(therapists.id, id)),
      db.delete(therapistTopics).where(eq(therapistTopics.therapistId, id)),
      ...(rows.length ? [db.insert(therapistTopics).values(rows)] : []),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
  return getAdminTherapist(db, id);
}

/** Reemplaza el horario semanal completo. Las citas ya agendadas no se modifican. */
export async function replaceAvailability(
  db: Db,
  id: string,
  input: z.output<typeof availabilityInputSchema>,
): Promise<AdminTherapist> {
  const current = await db.query.therapists.findFirst({ where: eq(therapists.id, id) });
  if (!current) throw new NotFoundError("Terapeuta no encontrado");
  const modalityIssues = input.rules.flatMap((r, i) =>
    r.modality && !current.modalities.includes(r.modality)
      ? [{ path: `rules.${i}.modality`, message: "El terapeuta no ofrece esta modalidad" }]
      : [],
  );
  if (modalityIssues.length) {
    throw new HttpError(400, "Datos inválidos", "VALIDATION_ERROR", modalityIssues);
  }
  await db.batch([
    db.delete(availabilityRules).where(eq(availabilityRules.therapistId, id)),
    ...(input.rules.length
      ? [db.insert(availabilityRules).values(input.rules.map((r) => ({ ...r, therapistId: id })))]
      : []),
  ]);
  return getAdminTherapist(db, id);
}

/**
 * Agrega un día sin atención. Devuelve cuántas citas activas hay ese día, para que el panel
 * avise que hay que reagendarlas (no se cancelan solas).
 */
export async function addException(
  db: Db,
  id: string,
  input: z.output<typeof exceptionInputSchema>,
  now = new Date(),
): Promise<{ exception: AdminException; conflicts: number }> {
  const current = await db.query.therapists.findFirst({ where: eq(therapists.id, id) });
  if (!current) throw new NotFoundError("Terapeuta no encontrado");
  if (input.date < toZonedParts(now).date) {
    throw new HttpError(400, "La fecha ya pasó", "VALIDATION_ERROR", [
      { path: "date", message: "Elige una fecha desde hoy" },
    ]);
  }
  let created;
  try {
    [created] = await db
      .insert(availabilityExceptions)
      .values({ therapistId: id, date: input.date, reason: input.reason || null })
      .returning();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new HttpError(409, "Ese día ya está marcado sin atención", "EXCEPTION_EXISTS");
    }
    throw error;
  }
  const dayStart = zonedTimeToUtc(input.date, "00:00");
  const dayEnd = zonedTimeToUtc(addDaysToDate(input.date, 1), "00:00");
  const [conflicts] = await db
    .select({ n: count() })
    .from(appointments)
    .where(
      and(
        eq(appointments.therapistId, id),
        inArray(appointments.status, [...ACTIVE_APPOINTMENT_STATUSES]),
        gte(appointments.startsAt, dayStart),
        lt(appointments.startsAt, dayEnd),
      ),
    );
  return {
    exception: { id: created!.id, date: created!.date, reason: created!.reason },
    conflicts: conflicts?.n ?? 0,
  };
}

export async function deleteException(db: Db, therapistId: string, exceptionId: string) {
  const deleted = await db
    .delete(availabilityExceptions)
    .where(
      and(
        eq(availabilityExceptions.id, exceptionId),
        eq(availabilityExceptions.therapistId, therapistId),
      ),
    )
    .returning({ id: availabilityExceptions.id });
  if (deleted.length === 0) throw new NotFoundError("Excepción no encontrada");
}
