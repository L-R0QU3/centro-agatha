import {
  type AdminMessage,
  type adminMessagesQuerySchema,
  type messageUpdateSchema,
  type Paginated,
} from "@centro-agatha/shared";
import { count, desc, eq, isNotNull, isNull } from "drizzle-orm";
import type { z } from "zod";
import type { Db } from "../../db/client";
import { contactMessages } from "../../db/schema";
import { NotFoundError } from "../../lib/errors";

const toAdminMessage = (m: typeof contactMessages.$inferSelect): AdminMessage => ({
  id: m.id,
  name: m.name,
  email: m.email,
  phone: m.phone,
  message: m.message,
  createdAt: m.createdAt.toISOString(),
  read: m.readAt !== null,
  archived: m.archivedAt !== null,
  anonymized: m.anonymizedAt !== null,
});

export async function listMessages(
  db: Db,
  query: z.output<typeof adminMessagesQuerySchema>,
): Promise<Paginated<AdminMessage>> {
  const where =
    query.box === "archived"
      ? isNotNull(contactMessages.archivedAt)
      : isNull(contactMessages.archivedAt);
  const [rows, total] = await Promise.all([
    db.query.contactMessages.findMany({
      where,
      orderBy: [desc(contactMessages.createdAt)],
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    }),
    db.select({ n: count() }).from(contactMessages).where(where),
  ]);
  const n = total[0]?.n ?? 0;
  return {
    items: rows.map(toAdminMessage),
    page: query.page,
    pageSize: query.pageSize,
    total: n,
    totalPages: Math.ceil(n / query.pageSize),
  };
}

export async function updateMessage(
  db: Db,
  id: string,
  input: z.output<typeof messageUpdateSchema>,
  now = new Date(),
): Promise<AdminMessage> {
  const set: Partial<typeof contactMessages.$inferInsert> = {};
  if (input.read !== undefined) set.readAt = input.read ? now : null;
  // Archivar también lo marca como leído
  if (input.archived !== undefined) {
    set.archivedAt = input.archived ? now : null;
    if (input.archived && input.read === undefined) set.readAt = now;
  }
  const [updated] = await db
    .update(contactMessages)
    .set(set)
    .where(eq(contactMessages.id, id))
    .returning();
  if (!updated) throw new NotFoundError("Mensaje no encontrado");
  return toAdminMessage(updated);
}

export async function deleteMessage(db: Db, id: string) {
  const deleted = await db
    .delete(contactMessages)
    .where(eq(contactMessages.id, id))
    .returning({ id: contactMessages.id });
  if (deleted.length === 0) throw new NotFoundError("Mensaje no encontrado");
}
