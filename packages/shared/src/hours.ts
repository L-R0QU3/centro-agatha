import { CENTER_HOURS, type OpeningHours, type Weekday } from "./constants";

/** Convierte "HH:MM" o "HH:MM:SS" a minutos desde medianoche. */
export function timeToMinutes(time: string): number {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
  if (!match) throw new Error(`Hora inválida: ${time}`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) throw new Error(`Hora inválida: ${time}`);
  return hours * 60 + minutes;
}

export function openingHoursFor(
  weekday: Weekday,
  hours: readonly OpeningHours[] = CENTER_HOURS,
): OpeningHours | undefined {
  return hours.find((h) => h.weekday === weekday);
}

/** ¿El rango [start, end) cae completo dentro del horario del centro ese día? */
export function isWithinOpeningHours(
  weekday: Weekday,
  start: string,
  end: string,
  hours: readonly OpeningHours[] = CENTER_HOURS,
): boolean {
  const day = openingHoursFor(weekday, hours);
  if (!day) return false;
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  return s < e && s >= timeToMinutes(day.opens) && e <= timeToMinutes(day.closes);
}
