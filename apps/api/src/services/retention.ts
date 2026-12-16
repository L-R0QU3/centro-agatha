import { RETENTION_DAYS } from "@centro-agatha/shared";
import { and, isNull, lt } from "drizzle-orm";
import type { Db } from "../db/client";
import { adminSessions, appointments, contactMessages } from "../db/schema";

export interface RetentionResult {
  appointments: number;
  messages: number;
  sessions: number;
}

/**
 * Política de retención (corre una vez al día con un Cron Trigger de Cloudflare):
 * - Citas que terminaron hace más de RETENTION_DAYS: se borran nombre, correo y teléfono.
 *   La cita queda (fecha, terapeuta, estado) para estadísticas, sin datos personales.
 * - Mensajes de contacto con más de RETENTION_DAYS: se borran remitente y contenido.
 * - Sesiones del panel vencidas: se eliminan.
 */
export async function runRetention(db: Db, now = new Date()): Promise<RetentionResult> {
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86_400_000);
  const [appts, messages, sessions] = await db.batch([
    db
      .update(appointments)
      .set({
        patientName: "Paciente anonimizado",
        patientEmail: "",
        patientPhone: "",
        anonymizedAt: now,
      })
      .where(and(lt(appointments.endsAt, cutoff), isNull(appointments.anonymizedAt)))
      .returning({ id: appointments.id }),
    db
      .update(contactMessages)
      .set({
        name: "Remitente anonimizado",
        email: "",
        phone: null,
        message: "[Contenido eliminado por la política de retención de datos]",
        anonymizedAt: now,
      })
      .where(and(lt(contactMessages.createdAt, cutoff), isNull(contactMessages.anonymizedAt)))
      .returning({ id: contactMessages.id }),
    db
      .delete(adminSessions)
      .where(lt(adminSessions.expiresAt, now))
      .returning({ id: adminSessions.tokenHash }),
  ]);
  return { appointments: appts.length, messages: messages.length, sessions: sessions.length };
}
