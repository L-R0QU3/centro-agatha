import type {
  TherapistDetail,
  TherapistFilters,
  TherapistSummary,
  WeeklyAvailability,
} from "@centro-agatha/shared";
import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/client";
import { therapists, therapistTopics, topics } from "../db/schema";

type TherapistRow = typeof therapists.$inferSelect & {
  topics: { weight: number; topic: typeof topics.$inferSelect }[];
};

function toSummary(row: TherapistRow): TherapistSummary {
  return {
    slug: row.slug,
    fullName: row.fullName,
    title: { es: row.titleEs, en: row.titleEn },
    gender: row.gender,
    approach: { es: row.approachEs, en: row.approachEn },
    bio: { es: row.bioEs, en: row.bioEn },
    yearsExperience: row.yearsExperience,
    languages: row.languages,
    ageGroups: row.ageGroups,
    modalities: row.modalities,
    offersCouples: row.offersCouples,
    isSupervisor: row.isSupervisor,
    avatarUrl: row.avatarUrl,
    isDemo: row.isDemo,
    topics: row.topics
      .map(({ weight, topic }) => ({
        slug: topic.slug,
        nameEs: topic.nameEs,
        nameEn: topic.nameEn,
        weight,
        sortOrder: topic.sortOrder,
      }))
      .sort((a, b) => b.weight - a.weight || a.sortOrder - b.sortOrder)
      .map(({ sortOrder: _sortOrder, ...topic }) => topic),
  };
}

/** "09:00:00" → "09:00" */
const hhmm = (time: string) => time.slice(0, 5);

/** Terapeutas activos, con filtros opcionales por grupo etario, modalidad y tema. */
export async function listTherapists(
  db: Db,
  filters: TherapistFilters = {},
): Promise<TherapistSummary[]> {
  const conditions: SQL[] = [eq(therapists.isActive, true)];

  // Los grupos etarios y modalidades son arreglos JSON: se buscan con json_each (SQLite / D1).
  if (filters.ageGroup) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM json_each(${therapists.ageGroups}) WHERE value = ${filters.ageGroup})`,
    );
  }
  if (filters.modality) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM json_each(${therapists.modalities}) WHERE value = ${filters.modality})`,
    );
  }
  if (filters.topic) {
    const withTopic = db
      .select({ id: therapistTopics.therapistId })
      .from(therapistTopics)
      .innerJoin(topics, eq(topics.id, therapistTopics.topicId))
      .where(eq(topics.slug, filters.topic));
    conditions.push(inArray(therapists.id, withTopic));
  }

  const rows = await db.query.therapists.findMany({
    where: and(...conditions),
    orderBy: [asc(therapists.sortOrder), asc(therapists.fullName)],
    with: { topics: { columns: { weight: true }, with: { topic: true } } },
  });
  return rows.map(toSummary);
}

/** Perfil completo de un terapeuta activo, o null si no existe. */
export async function getTherapistBySlug(db: Db, slug: string): Promise<TherapistDetail | null> {
  const row = await db.query.therapists.findFirst({
    where: and(eq(therapists.slug, slug), eq(therapists.isActive, true)),
    with: {
      topics: { columns: { weight: true }, with: { topic: true } },
      availabilityRules: true,
    },
  });
  if (!row) return null;

  const weeklyAvailability: WeeklyAvailability[] = row.availabilityRules
    .map((rule) => ({
      weekday: rule.weekday,
      start: hhmm(rule.startTime),
      end: hhmm(rule.endTime),
      modality: rule.modality,
    }))
    .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));

  return { ...toSummary(row), weeklyAvailability };
}
