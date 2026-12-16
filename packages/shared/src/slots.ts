/**
 * Generación de bloques reservables de la agenda.
 *
 * A partir de las reglas semanales de un terapeuta, sus excepciones (vacaciones) y las citas ya
 * tomadas, calcula los bloques libres de los próximos días, en hora de Santiago y convertidos a UTC.
 * Es una función pura: la API la usa para listar bloques y para validar una reserva antes de
 * guardarla (la BD, además, rechaza solapamientos con triggers).
 */
import { z } from "zod";
import { CENTER_TIMEZONE } from "./constants";
import { type Modality, MODALITIES } from "./domain";
import { addDaysToDate, toZonedParts, weekdayOfDate, zonedTimeToUtc } from "./time";

export interface SlotRule {
  weekday: number;
  start: string; // "HH:MM"
  end: string;
  /** null = cualquier modalidad que ofrezca el terapeuta */
  modality: Modality | null;
  slotMinutes: number;
  bufferMinutes: number;
}

export interface BusyRange {
  startsAt: Date;
  endsAt: Date;
}

export interface Slot {
  startsAt: string; // ISO UTC
  endsAt: string;
  /** Hora local "HH:MM" en Santiago, lista para mostrar */
  time: string;
  modalities: Modality[];
}

export interface SlotDay {
  date: string; // YYYY-MM-DD (Santiago)
  weekday: number;
  slots: Slot[];
}

export interface SlotOptions {
  rules: SlotRule[];
  /** Modalidades que ofrece el terapeuta (para reglas con modality = null) */
  therapistModalities: Modality[];
  exceptions: string[]; // fechas YYYY-MM-DD sin atención
  busy: BusyRange[];
  now: Date;
  /** Primer día a considerar (YYYY-MM-DD, Santiago). Por defecto, hoy. */
  fromDate?: string;
  days: number;
  /** Solo bloques de esta modalidad */
  modality?: Modality;
  /** Anticipación mínima para reservar */
  minNoticeHours?: number;
  timeZone?: string;
}

export const MAX_BOOKING_DAYS = 30;
export const MIN_NOTICE_HOURS = 12;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return h * 60 + m;
};
const toHHMM = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

const overlaps = (a: BusyRange, b: BusyRange) => a.startsAt < b.endsAt && b.startsAt < a.endsAt;

export function generateSlots(options: SlotOptions): SlotDay[] {
  const tz = options.timeZone ?? CENTER_TIMEZONE;
  const minNotice = (options.minNoticeHours ?? MIN_NOTICE_HOURS) * 3_600_000;
  const earliest = options.now.getTime() + minNotice;
  const firstDate = options.fromDate ?? toZonedParts(options.now, tz).date;
  const exceptions = new Set(options.exceptions);
  const days: SlotDay[] = [];

  for (let offset = 0; offset < Math.min(options.days, MAX_BOOKING_DAYS); offset++) {
    const date = addDaysToDate(firstDate, offset);
    const weekday = weekdayOfDate(date);
    const day: SlotDay = { date, weekday, slots: [] };

    if (!exceptions.has(date)) {
      // Un mismo horario puede venir de dos reglas (p. ej. online y presencial): se agrupan
      const byStart = new Map<string, Slot>();

      for (const rule of options.rules.filter((r) => r.weekday === weekday)) {
        const ruleModalities = rule.modality ? [rule.modality] : options.therapistModalities;
        const modalities = options.modality
          ? ruleModalities.filter((m) => m === options.modality)
          : ruleModalities;
        if (modalities.length === 0) continue;

        const end = toMinutes(rule.end);
        for (
          let start = toMinutes(rule.start);
          start + rule.slotMinutes <= end;
          start += rule.slotMinutes + rule.bufferMinutes
        ) {
          const startsAt = zonedTimeToUtc(date, toHHMM(start), tz);
          const endsAt = new Date(startsAt.getTime() + rule.slotMinutes * 60_000);
          if (startsAt.getTime() < earliest) continue;
          if (options.busy.some((b) => overlaps(b, { startsAt, endsAt }))) continue;

          const key = startsAt.toISOString();
          const existing = byStart.get(key);
          if (existing) {
            existing.modalities = [...new Set([...existing.modalities, ...modalities])];
          } else {
            byStart.set(key, {
              startsAt: key,
              endsAt: endsAt.toISOString(),
              time: toHHMM(start),
              modalities: [...modalities],
            });
          }
        }
      }
      day.slots = [...byStart.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    }
    days.push(day);
  }
  return days;
}

/** Busca un bloque exacto (para validar una reserva). */
export function findSlot(days: SlotDay[], startsAtIso: string): Slot | undefined {
  for (const day of days) {
    const slot = day.slots.find((s) => s.startsAt === startsAtIso);
    if (slot) return slot;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Contratos de la API de agenda
// ---------------------------------------------------------------------------

export const slotsQuerySchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  days: z.coerce.number().int().min(1).max(MAX_BOOKING_DAYS).default(14),
  modality: z.enum(MODALITIES).optional(),
});

export const slotSchema = z.object({
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  modalities: z.array(z.enum(MODALITIES)).min(1),
});

export const slotDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weekday: z.number().int().min(0).max(6),
  slots: z.array(slotSchema),
});

export const slotsResponseSchema = z.object({
  therapistSlug: z.string(),
  timezone: z.string(),
  days: z.array(slotDaySchema),
});
export type SlotsResponse = z.infer<typeof slotsResponseSchema>;
