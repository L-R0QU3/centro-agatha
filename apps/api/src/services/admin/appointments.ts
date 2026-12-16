import {
  type AdminAppointment,
  canTransition,
  type Paginated,
  type adminAppointmentsQuerySchema,
  type appointmentUpdateSchema,
} from "@centro-agatha/shared";
import { and, asc, count, desc, eq, gte, lt, or, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import type { Db } from "../../db/client";
import { appointments } from "../../db/schema";
import { HttpError, NotFoundError } from "../../lib/errors";
import { appointmentRelations, likePattern, toAdminAppointment } from "./common";

type Query = z.output<typeof adminAppointmentsQuerySchema>;

export async function listAppointments(
  db: Db,
  query: Query,
  now = new Date(),
): Promise<Paginated<AdminAppointment>> {
  const conditions: SQL[] = [];
  if (query.status) conditions.push(eq(appointments.status, query.status));
  if (query.therapistId) conditions.push(eq(appointments.therapistId, query.therapistId));
  if (query.when === "upcoming") conditions.push(gte(appointments.endsAt, now));
  if (query.when === "past") conditions.push(lt(appointments.endsAt, now));
  if (query.q) {
    const pattern = likePattern(query.q.toLowerCase());
    conditions.push(
      or(
        sql`lower(${appointments.patientName}) LIKE ${pattern} ESCAPE '\\'`,
        sql`lower(${appointments.patientEmail}) LIKE ${pattern} ESCAPE '\\'`,
        sql`upper(replace(${appointments.id}, '-', '')) LIKE ${`${query.q.toUpperCase().replace(/[^A-Z0-9]/g, "")}%`}`,
      )!,
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const orderBy =
    query.when === "upcoming" ? [asc(appointments.startsAt)] : [desc(appointments.startsAt)];

  const [rows, total] = await Promise.all([
    db.query.appointments.findMany({
      where,
      orderBy,
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
      with: appointmentRelations,
    }),
    db.select({ n: count() }).from(appointments).where(where),
  ]);
  const n = total[0]?.n ?? 0;
  return {
    items: rows.map(toAdminAppointment),
    page: query.page,
    pageSize: query.pageSize,
    total: n,
    totalPages: Math.ceil(n / query.pageSize),
  };
}

/**
 * Cambia el estado de una cita: pendiente → confirmada o cancelada; confirmada → realizada o
 * cancelada. Una cita solo se puede marcar como realizada cuando ya comenzó.
 */
export async function updateAppointment(
  db: Db,
  id: string,
  input: z.output<typeof appointmentUpdateSchema>,
  now = new Date(),
): Promise<AdminAppointment> {
  const current = await db.query.appointments.findFirst({ where: eq(appointments.id, id) });
  if (!current) throw new NotFoundError("Cita no encontrada");
  if (!canTransition(current.status, input.status)) {
    throw new HttpError(
      409,
      `No se puede pasar de "${current.status}" a "${input.status}"`,
      "INVALID_TRANSITION",
    );
  }
  if (input.status === "completed" && current.startsAt > now) {
    throw new HttpError(
      422,
      "La cita aún no ocurre: no se puede marcar como realizada",
      "NOT_STARTED",
    );
  }

  await db
    .update(appointments)
    .set({
      status: input.status,
      ...(input.status === "confirmed" ? { confirmedAt: now } : {}),
      ...(input.status === "cancelled"
        ? { cancelledAt: now, cancelReason: input.cancelReason }
        : {}),
    })
    .where(eq(appointments.id, id));

  const updated = await db.query.appointments.findFirst({
    where: eq(appointments.id, id),
    with: appointmentRelations,
  });
  return toAdminAppointment(updated!);
}
