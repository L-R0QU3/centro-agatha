import {
  addDaysToDate,
  type AppointmentData,
  type AppointmentResponse,
  findSlot,
  generateSlots,
  type MatchCandidate,
  type MatchInput,
  type MatchResponse,
  matchTherapists,
  MAX_BOOKING_DAYS,
  type Modality,
  PRIVACY_POLICY_VERSION,
  type SlotDay,
  toZonedParts,
} from "@centro-agatha/shared";
import { and, eq, gt, gte, inArray, lt } from "drizzle-orm";
import type { Db } from "../db/client";
import { appointments, availabilityExceptions, therapists, topics } from "../db/schema";
import { HttpError, NotFoundError } from "../lib/errors";
import { getTherapistBySlug, listTherapists } from "./therapists";

// ---------------------------------------------------------------------------
// Match
// ---------------------------------------------------------------------------

/** Ranking de terapeutas para un cuestionario. Las respuestas no se guardan. */
export async function runMatch(db: Db, input: MatchInput): Promise<MatchResponse> {
  const summaries = await listTherapists(db);
  const details = await Promise.all(summaries.map((t) => getTherapistBySlug(db, t.slug)));
  const candidates: MatchCandidate[] = details.filter((t) => t !== null);

  const outcome = matchTherapists(candidates, input);
  const bySlug = new Map(summaries.map((t) => [t.slug, t]));
  return {
    relaxed: outcome.relaxed,
    results: outcome.results.flatMap((result) => {
      const therapist = bySlug.get(result.slug);
      return therapist ? [{ score: result.score, reasons: result.reasons, therapist }] : [];
    }),
  };
}

// ---------------------------------------------------------------------------
// Bloques disponibles
// ---------------------------------------------------------------------------

async function activeTherapist(db: Db, slug: string) {
  const row = await db.query.therapists.findFirst({
    where: and(eq(therapists.slug, slug), eq(therapists.isActive, true)),
    with: { availabilityRules: true },
  });
  if (!row) throw new NotFoundError("Terapeuta no encontrado");
  return row;
}

export interface SlotQuery {
  from?: string;
  days: number;
  modality?: Modality;
}

/** Bloques libres de un terapeuta en un rango de días (hora de Santiago). */
export async function listSlots(
  db: Db,
  slug: string,
  query: SlotQuery,
  now: Date = new Date(),
): Promise<SlotDay[]> {
  const therapist = await activeTherapist(db, slug);
  const today = toZonedParts(now).date;
  // No se puede consultar el pasado ni más allá del horizonte de reservas
  const lastDate = addDaysToDate(today, MAX_BOOKING_DAYS - 1);
  const from = query.from && query.from > today ? query.from : today;
  if (from > lastDate) return [];
  const days = Math.min(
    query.days,
    Math.round((Date.parse(lastDate) - Date.parse(from)) / 86_400_000) + 1,
  );

  // Rango amplio en UTC para traer excepciones y citas que puedan afectar
  const rangeStart = new Date(Date.parse(`${from}T00:00:00Z`) - 86_400_000);
  const rangeEnd = new Date(Date.parse(`${addDaysToDate(from, days)}T00:00:00Z`) + 86_400_000);

  const [exceptions, busy] = await Promise.all([
    db
      .select({ date: availabilityExceptions.date })
      .from(availabilityExceptions)
      .where(
        and(
          eq(availabilityExceptions.therapistId, therapist.id),
          gte(availabilityExceptions.date, from),
        ),
      ),
    db
      .select({ startsAt: appointments.startsAt, endsAt: appointments.endsAt })
      .from(appointments)
      .where(
        and(
          eq(appointments.therapistId, therapist.id),
          inArray(appointments.status, ["pending", "confirmed"]),
          lt(appointments.startsAt, rangeEnd),
          gt(appointments.endsAt, rangeStart),
        ),
      ),
  ]);

  return generateSlots({
    rules: therapist.availabilityRules.map((r) => ({
      weekday: r.weekday,
      start: r.startTime,
      end: r.endTime,
      modality: r.modality,
      slotMinutes: r.slotMinutes,
      bufferMinutes: r.bufferMinutes,
    })),
    therapistModalities: therapist.modalities,
    exceptions: exceptions.map((e) => e.date),
    busy,
    now,
    fromDate: from,
    days,
    modality: query.modality,
  });
}

// ---------------------------------------------------------------------------
// Reserva
// ---------------------------------------------------------------------------

const isSlotConflict = (error: unknown): boolean => {
  let current: unknown = error;
  while (current instanceof Error) {
    if (/APPOINTMENT_OVERLAP|UNIQUE constraint failed/.test(current.message)) return true;
    current = current.cause;
  }
  return false;
};

/**
 * Crea una solicitud de hora en estado "pending". Antes de guardar vuelve a calcular los bloques
 * del día: si el horario ya no existe o se tomó, responde 409. Si dos personas reservan a la vez,
 * la BD rechaza la segunda (índice único + triggers) y también se responde 409.
 */
export async function createAppointment(
  db: Db,
  data: AppointmentData,
  now: Date = new Date(),
): Promise<AppointmentResponse> {
  const therapist = await activeTherapist(db, data.therapistSlug);
  const startsAtDate = new Date(data.startsAt);
  const date = toZonedParts(startsAtDate).date;

  const day = await listSlots(db, data.therapistSlug, { from: date, days: 1 }, now);
  const slot = findSlot(day, startsAtDate.toISOString());
  if (!slot) {
    throw new HttpError(
      409,
      "Ese horario ya no está disponible. Elige otro, por favor.",
      "SLOT_UNAVAILABLE",
    );
  }
  if (!slot.modalities.includes(data.modality)) {
    throw new HttpError(
      422,
      "La modalidad elegida no está disponible en ese horario.",
      "MODALITY_UNAVAILABLE",
    );
  }

  let reasonTopicId: string | null = null;
  if (data.reasonTopic) {
    const [topic] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(eq(topics.slug, data.reasonTopic));
    if (!topic) {
      throw new HttpError(400, "Datos inválidos", "VALIDATION_ERROR", [
        { path: "reasonTopic", message: "Motivo desconocido" },
      ]);
    }
    reasonTopicId = topic.id;
  }

  try {
    const [created] = await db
      .insert(appointments)
      .values({
        therapistId: therapist.id,
        startsAt: startsAtDate,
        endsAt: new Date(slot.endsAt),
        modality: data.modality,
        status: "pending",
        patientName: data.patientName,
        patientEmail: data.patientEmail,
        patientPhone: data.patientPhone,
        forWhom: data.forWhom,
        reasonTopicId,
        consentAt: now,
        privacyVersion: PRIVACY_POLICY_VERSION,
      })
      .returning({ id: appointments.id });

    return {
      reference: (created?.id ?? "").replaceAll("-", "").slice(0, 8).toUpperCase(),
      status: "pending",
      therapist: { slug: therapist.slug, fullName: therapist.fullName },
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      modality: data.modality,
    };
  } catch (error) {
    if (isSlotConflict(error)) {
      throw new HttpError(
        409,
        "Alguien acaba de reservar ese horario. Elige otro, por favor.",
        "SLOT_TAKEN",
      );
    }
    throw error;
  }
}
