import type { AdminAppointment } from "@centro-agatha/shared";
import type { appointments, therapists, topics } from "../../db/schema";
import { HttpError } from "../../lib/errors";

/** ¿El error (o su causa) es una violación de unicidad de SQLite? */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  while (current instanceof Error) {
    if (/UNIQUE constraint failed/.test(current.message)) return true;
    current = current.cause;
  }
  return false;
}

export const slugTaken = () =>
  new HttpError(409, "Ese identificador (slug) ya está en uso", "SLUG_TAKEN", [
    { path: "slug", message: "Ya existe otro registro con este slug" },
  ]);

/** Código corto de referencia de una cita (el mismo que recibe el paciente). */
export const appointmentReference = (id: string) =>
  id.replaceAll("-", "").slice(0, 8).toUpperCase();

/** Escapa comodines de LIKE para buscar texto literal. */
export const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

export type AppointmentWithRelations = typeof appointments.$inferSelect & {
  therapist: Pick<typeof therapists.$inferSelect, "id" | "slug" | "fullName">;
  reasonTopic: Pick<typeof topics.$inferSelect, "slug" | "nameEs"> | null;
};

export function toAdminAppointment(row: AppointmentWithRelations): AdminAppointment {
  return {
    id: row.id,
    reference: appointmentReference(row.id),
    status: row.status,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    modality: row.modality,
    therapist: { id: row.therapist.id, slug: row.therapist.slug, fullName: row.therapist.fullName },
    patientName: row.patientName,
    patientEmail: row.patientEmail,
    patientPhone: row.patientPhone,
    forWhom: row.forWhom,
    reasonTopic: row.reasonTopic
      ? { slug: row.reasonTopic.slug, nameEs: row.reasonTopic.nameEs }
      : null,
    cancelReason: row.cancelReason,
    isDemo: row.isDemo,
    anonymized: row.anonymizedAt !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

export const appointmentRelations = {
  therapist: { columns: { id: true, slug: true, fullName: true } },
  reasonTopic: { columns: { slug: true, nameEs: true } },
} as const;
