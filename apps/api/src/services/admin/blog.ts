import {
  type AdminCategory,
  type AdminPost,
  type AdminPostListItem,
  type categoryInputSchema,
  type postInputSchema,
  readingMinutes,
} from "@centro-agatha/shared";
import { count, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import type { Db } from "../../db/client";
import { blogCategories, blogPosts, therapists } from "../../db/schema";
import { HttpError, NotFoundError } from "../../lib/errors";
import { isUniqueViolation, slugTaken } from "./common";

type PostData = z.output<typeof postInputSchema>;
type CategoryData = z.output<typeof categoryInputSchema>;

export async function listAdminPosts(db: Db): Promise<AdminPostListItem[]> {
  const rows = await db.query.blogPosts.findMany({
    orderBy: [desc(blogPosts.updatedAt)],
    with: { category: true, author: { columns: { fullName: true } } },
  });
  return rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    status: p.status,
    category: p.category?.nameEs ?? null,
    author: p.author?.fullName ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
    isDemo: p.isDemo,
  }));
}

export async function getAdminPost(db: Db, id: string): Promise<AdminPost> {
  const p = await db.query.blogPosts.findFirst({
    where: eq(blogPosts.id, id),
    with: { category: { columns: { slug: true } } },
  });
  if (!p) throw new NotFoundError("Artículo no encontrado");
  return {
    id: p.id,
    isDemo: p.isDemo,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    readingMinutes: p.readingMinutes,
    data: {
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      contentMd: p.contentMd,
      categorySlug: p.category?.slug ?? null,
      authorTherapistId: p.authorTherapistId,
      status: p.status,
    },
  };
}

/** Resuelve categoría y autor; devuelve las columnas listas para guardar. */
async function postColumns(db: Db, data: PostData) {
  let categoryId: string | null = null;
  if (data.categorySlug) {
    const category = await db.query.blogCategories.findFirst({
      where: eq(blogCategories.slug, data.categorySlug),
    });
    if (!category) {
      throw new HttpError(400, "La categoría no existe", "VALIDATION_ERROR", [
        { path: "categorySlug", message: "Categoría desconocida" },
      ]);
    }
    categoryId = category.id;
  }
  if (data.authorTherapistId) {
    const author = await db.query.therapists.findFirst({
      where: eq(therapists.id, data.authorTherapistId),
    });
    if (!author) {
      throw new HttpError(400, "El autor no existe", "VALIDATION_ERROR", [
        { path: "authorTherapistId", message: "Terapeuta desconocido" },
      ]);
    }
  }
  return {
    slug: data.slug,
    title: data.title,
    excerpt: data.excerpt,
    contentMd: data.contentMd,
    categoryId,
    authorTherapistId: data.authorTherapistId,
    status: data.status,
    readingMinutes: readingMinutes(data.contentMd),
  };
}

async function ensureSlugFree(db: Db, slug: string, exceptId?: string) {
  const existing = await db.query.blogPosts.findFirst({ where: eq(blogPosts.slug, slug) });
  if (existing && existing.id !== exceptId) throw slugTaken();
}

export async function createPost(db: Db, data: PostData, now = new Date()): Promise<AdminPost> {
  await ensureSlugFree(db, data.slug);
  const values = await postColumns(db, data);
  try {
    const [created] = await db
      .insert(blogPosts)
      .values({ ...values, isDemo: false, publishedAt: data.status === "published" ? now : null })
      .returning({ id: blogPosts.id });
    return getAdminPost(db, created!.id);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

/**
 * Actualiza un artículo. La fecha de publicación se fija la primera vez que se publica y se
 * conserva si después vuelve a borrador (así no "salta" al inicio del blog al republicarlo).
 */
export async function updatePost(
  db: Db,
  id: string,
  data: PostData,
  now = new Date(),
): Promise<AdminPost> {
  const current = await db.query.blogPosts.findFirst({ where: eq(blogPosts.id, id) });
  if (!current) throw new NotFoundError("Artículo no encontrado");
  await ensureSlugFree(db, data.slug, id);
  const values = await postColumns(db, data);
  try {
    await db
      .update(blogPosts)
      .set({
        ...values,
        publishedAt: current.publishedAt ?? (data.status === "published" ? now : null),
      })
      .where(eq(blogPosts.id, id));
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
  return getAdminPost(db, id);
}

export async function deletePost(db: Db, id: string) {
  const deleted = await db
    .delete(blogPosts)
    .where(eq(blogPosts.id, id))
    .returning({ id: blogPosts.id });
  if (deleted.length === 0) throw new NotFoundError("Artículo no encontrado");
}

// ---------------------------------------------------------------------------
// Categorías
// ---------------------------------------------------------------------------

export async function listAdminCategories(db: Db): Promise<AdminCategory[]> {
  const [rows, counts] = await Promise.all([
    db.query.blogCategories.findMany({
      orderBy: [blogCategories.sortOrder, blogCategories.nameEs],
    }),
    db
      .select({ categoryId: blogPosts.categoryId, n: count() })
      .from(blogPosts)
      .groupBy(blogPosts.categoryId),
  ]);
  const by = new Map(counts.map((c) => [c.categoryId, c.n]));
  return rows.map((c) => ({
    id: c.id,
    slug: c.slug,
    nameEs: c.nameEs,
    nameEn: c.nameEn,
    postCount: by.get(c.id) ?? 0,
  }));
}

export async function saveCategory(
  db: Db,
  data: CategoryData,
  id?: string,
): Promise<AdminCategory> {
  const clash = await db.query.blogCategories.findFirst({
    where: eq(blogCategories.slug, data.slug),
  });
  if (clash && clash.id !== id) throw slugTaken();
  try {
    if (id) {
      const updated = await db
        .update(blogCategories)
        .set(data)
        .where(eq(blogCategories.id, id))
        .returning({ id: blogCategories.id });
      if (updated.length === 0) throw new NotFoundError("Categoría no encontrada");
    } else {
      await db.insert(blogCategories).values(data);
    }
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
  const all = await listAdminCategories(db);
  return all.find((c) => c.slug === data.slug)!;
}

/** Al borrar una categoría, sus artículos quedan sin categoría (ON DELETE SET NULL). */
export async function deleteCategory(db: Db, id: string) {
  const deleted = await db
    .delete(blogCategories)
    .where(eq(blogCategories.id, id))
    .returning({ id: blogCategories.id });
  if (deleted.length === 0) throw new NotFoundError("Categoría no encontrada");
}
