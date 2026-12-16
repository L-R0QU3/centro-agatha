import { CENTER_TIMEZONE } from "@centro-agatha/shared";

const dateTime = new Intl.DateTimeFormat("es-CL", {
  timeZone: CENTER_TIMEZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dateOnly = new Intl.DateTimeFormat("es-CL", {
  timeZone: CENTER_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "lun, 21 dic, 18:00" en hora de Santiago */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => dateOnly.format(new Date(iso));

/** "2026-12-21" → "lun 21 dic 2026" */
export const formatIsoDay = (date: string) =>
  new Intl.DateTimeFormat("es-CL", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
