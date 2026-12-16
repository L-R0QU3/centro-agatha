/**
 * Sistema Match: "Encuentra TU terapeuta".
 *
 * Un cuestionario corto produce un ranking de terapeutas con un puntaje de 0 a 100 y la lista de
 * motivos por los que cada uno coincide (puntaje explicable). Es una función pura: la usa la API,
 * y las respuestas del cuestionario NO se guardan en ninguna parte.
 *
 * Reglas:
 *  - Filtros obligatorios: grupo etario, modalidad (si se eligió una) y terapia de pareja.
 *  - Puntaje: temas 45 · grupo etario 20 · modalidad 15 · horario 10 · preferencias 10.
 *  - Si nadie pasa los filtros, se relaja la modalidad y luego el resto (resultado "aproximado").
 */
import { z } from "zod";
import { AGE_GROUPS, type AgeGroup, FOR_WHOM, MODALITIES, type Modality } from "./domain";
import type { TherapistSummary, WeeklyAvailability } from "./api";

// ---------------------------------------------------------------------------
// Entrada del cuestionario
// ---------------------------------------------------------------------------

export const TIME_PREFERENCES = ["morning", "afternoon", "saturday"] as const;
export type TimePreference = (typeof TIME_PREFERENCES)[number];

export const matchInputSchema = z
  .object({
    forWhom: z.enum(FOR_WHOM),
    ageGroup: z.enum(AGE_GROUPS),
    /** Hasta 2 motivos generales (slugs de temas). Vacío = "no lo tengo claro". */
    topics: z
      .array(
        z
          .string()
          .regex(/^[a-z0-9-]+$/)
          .max(60),
      )
      .max(2)
      .default([]),
    modality: z.enum([...MODALITIES, "any"]).default("any"),
    gender: z.enum(["female", "male", "any"]).default("any"),
    englishSessions: z.boolean().default(false),
    time: z.enum([...TIME_PREFERENCES, "any"]).default("any"),
  })
  .refine((input) => input.forWhom !== "couple" || input.ageGroup === "adult", {
    message: "La terapia de pareja es para personas adultas",
    path: ["ageGroup"],
  });
export type MatchInput = z.input<typeof matchInputSchema>;
export type MatchQuery = z.output<typeof matchInputSchema>;

// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------

/** Motivo de coincidencia, estructurado para que la web lo traduzca ("coincide en: …"). */
export type MatchReason =
  | { type: "ageGroup"; value: AgeGroup }
  | { type: "modality"; value: Modality }
  | { type: "topic"; value: string }
  | { type: "couples" }
  | { type: "gender" }
  | { type: "english" }
  | { type: "time"; value: TimePreference };

export interface MatchResult {
  slug: string;
  score: number;
  reasons: MatchReason[];
}

export interface MatchOutcome {
  results: MatchResult[];
  /** true si nadie cumplía todos los filtros y se muestran opciones aproximadas */
  relaxed: boolean;
}

export type MatchCandidate = Pick<
  TherapistSummary,
  "slug" | "gender" | "languages" | "ageGroups" | "modalities" | "offersCouples" | "topics"
> & { weeklyAvailability: WeeklyAvailability[] };

export const WEIGHTS = {
  topics: 45,
  ageGroup: 20,
  modality: 15,
  time: 10,
  preferences: 10,
} as const;

// ---------------------------------------------------------------------------
// Lógica
// ---------------------------------------------------------------------------

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return h * 60 + m;
};

/** ¿Tiene bloques en la franja preferida? Mañana < 13:00 · Tarde > 14:00 (lun–vie) · Sábado. */
export function fitsTime(availability: WeeklyAvailability[], time: TimePreference): boolean {
  return availability.some((slot) => {
    if (time === "saturday") return slot.weekday === 6;
    if (slot.weekday < 1 || slot.weekday > 5) return false;
    return time === "morning" ? toMinutes(slot.start) < 13 * 60 : toMinutes(slot.end) > 14 * 60;
  });
}

function passesFilters(
  therapist: MatchCandidate,
  query: MatchQuery,
  relax: { modality: boolean; couples: boolean },
): boolean {
  if (!therapist.ageGroups.includes(query.ageGroup)) return false;
  if (
    !relax.modality &&
    query.modality !== "any" &&
    !therapist.modalities.includes(query.modality)
  ) {
    return false;
  }
  if (!relax.couples && query.forWhom === "couple" && !therapist.offersCouples) return false;
  return true;
}

function scoreOne(therapist: MatchCandidate, query: MatchQuery): MatchResult {
  const reasons: MatchReason[] = [];
  let score = 0;

  // Temas (45): cada tema elegido aporta según qué tan central es para el terapeuta (peso 1–3)
  if (query.topics.length === 0) {
    score += WEIGHTS.topics / 2; // sin motivo definido: puntaje neutro
  } else {
    const perTopic = WEIGHTS.topics / query.topics.length;
    for (const slug of query.topics) {
      const match = therapist.topics.find((t) => t.slug === slug);
      if (match) {
        score += (perTopic * match.weight) / 3;
        reasons.push({ type: "topic", value: slug });
      }
    }
  }

  // Grupo etario (20)
  if (therapist.ageGroups.includes(query.ageGroup)) {
    score += WEIGHTS.ageGroup;
    reasons.push({ type: "ageGroup", value: query.ageGroup });
  }

  // Modalidad (15)
  if (query.modality === "any") {
    score += WEIGHTS.modality;
  } else if (therapist.modalities.includes(query.modality)) {
    score += WEIGHTS.modality;
    reasons.push({ type: "modality", value: query.modality });
  }

  // Pareja (dentro del filtro; suma como motivo)
  if (query.forWhom === "couple" && therapist.offersCouples) reasons.push({ type: "couples" });

  // Horario (10)
  if (query.time === "any") {
    score += WEIGHTS.time;
  } else if (fitsTime(therapist.weeklyAvailability, query.time)) {
    score += WEIGHTS.time;
    reasons.push({ type: "time", value: query.time });
  }

  // Preferencias (10): género (5) + inglés (5)
  if (query.gender === "any") {
    score += WEIGHTS.preferences / 2;
  } else if (therapist.gender === query.gender) {
    score += WEIGHTS.preferences / 2;
    reasons.push({ type: "gender" });
  }
  if (!query.englishSessions) {
    score += WEIGHTS.preferences / 2;
  } else if (therapist.languages.includes("en")) {
    score += WEIGHTS.preferences / 2;
    reasons.push({ type: "english" });
  }

  return { slug: therapist.slug, score: Math.round(score), reasons };
}

/** Ranking de terapeutas para un cuestionario. `candidates` debe venir en el orden del sitio. */
export function matchTherapists(candidates: MatchCandidate[], input: MatchInput): MatchOutcome {
  const query = matchInputSchema.parse(input);
  const rank = (list: MatchCandidate[]) =>
    list
      .map((t, index) => ({ result: scoreOne(t, query), index }))
      .sort((a, b) => b.result.score - a.result.score || a.index - b.index)
      .map(({ result }) => result);

  const strict = candidates.filter((t) =>
    passesFilters(t, query, { modality: false, couples: false }),
  );
  if (strict.length > 0) return { results: rank(strict), relaxed: false };

  // Nadie cumple todo: primero se relaja la modalidad, luego también la terapia de pareja
  for (const relax of [
    { modality: true, couples: false },
    { modality: true, couples: true },
  ]) {
    const approx = candidates.filter((t) => passesFilters(t, query, relax));
    if (approx.length > 0) return { results: rank(approx).slice(0, 3), relaxed: true };
  }
  return { results: [], relaxed: true };
}

// ---------------------------------------------------------------------------
// Respuesta de la API
// ---------------------------------------------------------------------------

const matchReasonSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ageGroup"), value: z.enum(AGE_GROUPS) }),
  z.object({ type: z.literal("modality"), value: z.enum(MODALITIES) }),
  z.object({ type: z.literal("topic"), value: z.string() }),
  z.object({ type: z.literal("couples") }),
  z.object({ type: z.literal("gender") }),
  z.object({ type: z.literal("english") }),
  z.object({ type: z.literal("time"), value: z.enum(TIME_PREFERENCES) }),
]);

export { matchReasonSchema };
