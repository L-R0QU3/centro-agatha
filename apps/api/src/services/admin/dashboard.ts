import { ACTIVE_APPOINTMENT_STATUSES, type Dashboard, RETENTION_DAYS } from "@centro-agatha/shared";
import { and, asc, count, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import type { Db } from "../../db/client";
import { appointments, blogPosts, contactMessages, therapists } from "../../db/schema";
import { appointmentRelations, toAdminAppointment } from "./common";

export async function getDashboard(db: Db, now = new Date()): Promise<Dashboard> {
  const weekAhead = new Date(now.getTime() + 7 * 86_400_000);
  const active = inArray(appointments.status, [...ACTIVE_APPOINTMENT_STATUSES]);

  const [pending, week, unread, activeTherapists, posts, upcoming] = await Promise.all([
    db
      .select({ n: count() })
      .from(appointments)
      .where(and(eq(appointments.status, "pending"), gte(appointments.endsAt, now))),
    db
      .select({ n: count() })
      .from(appointments)
      .where(and(active, gte(appointments.startsAt, now), lt(appointments.startsAt, weekAhead))),
    db
      .select({ n: count() })
      .from(contactMessages)
      .where(and(isNull(contactMessages.readAt), isNull(contactMessages.archivedAt))),
    db.select({ n: count() }).from(therapists).where(eq(therapists.isActive, true)),
    db.select({ status: blogPosts.status, n: count() }).from(blogPosts).groupBy(blogPosts.status),
    db.query.appointments.findMany({
      where: and(active, gte(appointments.endsAt, now)),
      orderBy: [asc(appointments.startsAt)],
      limit: 6,
      with: appointmentRelations,
    }),
  ]);

  return {
    counts: {
      pendingAppointments: pending[0]?.n ?? 0,
      upcomingWeek: week[0]?.n ?? 0,
      unreadMessages: unread[0]?.n ?? 0,
      activeTherapists: activeTherapists[0]?.n ?? 0,
      publishedPosts: posts.find((p) => p.status === "published")?.n ?? 0,
      draftPosts: posts.find((p) => p.status === "draft")?.n ?? 0,
    },
    upcoming: upcoming.map(toAdminAppointment),
    retentionDays: RETENTION_DAYS,
  };
}
