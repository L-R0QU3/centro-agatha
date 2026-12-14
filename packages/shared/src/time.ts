import { CENTER_TIMEZONE, type Weekday } from "./constants";

/**
 * Utilidades de zona horaria sin dependencias, basadas en Intl.
 * Chile cambia de horario (UTC-3 en verano, UTC-4 en invierno), así que nunca se asume un offset fijo.
 */

/** Offset de la zona respecto a UTC, en minutos, para un instante dado (p. ej. -180). */
export function getTimeZoneOffsetMinutes(
  instant: Date,
  timeZone: string = CENTER_TIMEZONE,
): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  }).formatToParts(instant);
  const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!match) return 0; // "GMT" a secas = UTC
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3]));
}

/** Fecha local "YYYY-MM-DD" + hora local "HH:MM" en la zona → instante UTC. */
export function zonedTimeToUtc(
  date: string,
  time: string,
  timeZone: string = CENTER_TIMEZONE,
): Date {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time);
  if (!dateMatch || !timeMatch) throw new Error(`Fecha u hora inválida: ${date} ${time}`);

  const asIfUtc = Date.UTC(
    Number(dateMatch[1]),
    Number(dateMatch[2]) - 1,
    Number(dateMatch[3]),
    Number(timeMatch[1]),
    Number(timeMatch[2]),
  );
  // Dos pasadas para resolver correctamente los días de cambio de horario.
  const firstOffset = getTimeZoneOffsetMinutes(new Date(asIfUtc), timeZone);
  let utc = asIfUtc - firstOffset * 60_000;
  const secondOffset = getTimeZoneOffsetMinutes(new Date(utc), timeZone);
  if (secondOffset !== firstOffset) utc = asIfUtc - secondOffset * 60_000;
  return new Date(utc);
}

export interface ZonedParts {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  weekday: Weekday;
}

/** Instante UTC → fecha, hora y día de la semana en la zona. */
export function toZonedParts(instant: Date, timeZone: string = CENTER_TIMEZONE): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
    weekday: weekdays.indexOf(get("weekday")) as Weekday,
  };
}

/** Suma días a una fecha "YYYY-MM-DD" (aritmética de calendario, sin zona). */
export function addDaysToDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const result = new Date(Date.UTC(y, m - 1, d + days));
  return result.toISOString().slice(0, 10);
}

/** Día de la semana de una fecha "YYYY-MM-DD" (0 = domingo). */
export function weekdayOfDate(date: string): Weekday {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as Weekday;
}
