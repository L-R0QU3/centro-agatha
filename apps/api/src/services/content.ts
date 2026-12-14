import type {
  BlogCategory,
  BlogListQuery,
  BlogPost,
  BlogPostSummary,
  ContactData,
  Paginated,
  Testimonial,
  Topic,
} from "@centro-agatha/shared";
import { PRIVACY_POLICY_VERSION } from "@centro-agatha/shared";
import { and, asc, count, desc, eq, lte, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/client";
import {
  blogCategories,
  blogPosts,
  contactMessages,
  testimonials,
  therapists,
  topics,
} from "../db/schema";

// ---------------------------------------------------------------------------
// Temas
// ---------------------------------------------------------------------------

export async function listTopics(db: Db): Promise<Topic[]> {
  return db
    .select({ slug: topics.slug, nameEs: topics.nameEs, nameEn: topics.nameEn })
    .from(topics)
    .orderBy(asc(topics.sortOrder), asc(topics.nameEs));
}

// ---------------------------------------------------------------------------
// Blog
// ---------------------------------------------------------------------------

/** Solo artículos publicados cuya fecha de publicación ya llegó. */
const isVisible = () =>
  and(eq(blogPosts.status, "published"), lte(blogPosts.publishedAt, sql`now()`));

export async function listBlogCategories(db: Db): Promise<BlogCategory[]> {
  const rows = await db
    .select({
      slug: blogCategories.slug,
      nameEs: blogCategories.nameEs,
      nameEn: blogCategories.nameEn,
      postCount: count(blogPosts.id),
    })
    .from(blogCategories)
    .leftJoin(blogPosts, and(eq(blogPosts.categoryId, blogCategories.id), isVisible()))
    .groupBy(blogCategories.id)
    .orderBy(asc(blogCategories.sortOrder));
  return rows;
}

const summaryColumns = {
  slug: blogPosts.slug,
  title: blogPosts.title,
  excerpt: blogPosts.excerpt,
  coverUrl: blogPosts.coverUrl,
  readingMinutes: blogPosts.readingMinutes,
  publishedAt: blogPosts.publishedAt,
  isDemo: blogPosts.isDemo,
  categorySlug: blogCategories.slug,
  categoryNameEs: blogCategories.nameEs,
  categoryNameEn: blogCategories.nameEn,
  authorSlug: therapists.slug,
  authorName: therapists.fullName,
};

type SummaryRow = {
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  readingMinutes: number;
  publishedAt: Date | null;
  isDemo: boolean;
  categorySlug: string | null;
  categoryNameEs: string | null;
  categoryNameEn: string | null;
  authorSlug: string | null;
  authorName: string | null;
};

function toPostSummary(row: SummaryRow): BlogPostSummary {
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    coverUrl: row.coverUrl,
    readingMinutes: row.readingMinutes,
    // isVisible() garantiza que publishedAt existe
    publishedAt: (row.publishedAt ?? new Date(0)).toISOString(),
    isDemo: row.isDemo,
    category:
      row.categorySlug && row.categoryNameEs && row.categoryNameEn
        ? { slug: row.categorySlug, nameEs: row.categoryNameEs, nameEn: row.categoryNameEn }
        : null,
    author:
      row.authorSlug && row.authorName ? { slug: row.authorSlug, fullName: row.authorName } : null,
  };
}

export async function listBlogPosts(
  db: Db,
  query: BlogListQuery,
): Promise<Paginated<BlogPostSummary>> {
  const conditions: (SQL | undefined)[] = [isVisible()];
  if (query.category) conditions.push(eq(blogCategories.slug, query.category));
  const where = and(...conditions);

  const [rows, totals] = await Promise.all([
    db
      .select(summaryColumns)
      .from(blogPosts)
      .leftJoin(blogCategories, eq(blogCategories.id, blogPosts.categoryId))
      .leftJoin(therapists, eq(therapists.id, blogPosts.authorTherapistId))
      .where(where)
      .orderBy(desc(blogPosts.publishedAt), asc(blogPosts.slug))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db
      .select({ total: count() })
      .from(blogPosts)
      .leftJoin(blogCategories, eq(blogCategories.id, blogPosts.categoryId))
      .where(where),
  ]);

  const total = totals[0]?.total ?? 0;
  return {
    items: rows.map(toPostSummary),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.ceil(total / query.pageSize),
  };
}

export async function getBlogPostBySlug(db: Db, slug: string): Promise<BlogPost | null> {
  const [row] = await db
    .select({ ...summaryColumns, contentMd: blogPosts.contentMd })
    .from(blogPosts)
    .leftJoin(blogCategories, eq(blogCategories.id, blogPosts.categoryId))
    .leftJoin(therapists, eq(therapists.id, blogPosts.authorTherapistId))
    .where(and(eq(blogPosts.slug, slug), isVisible()))
    .limit(1);
  if (!row) return null;
  return { ...toPostSummary(row), contentMd: row.contentMd };
}

// ---------------------------------------------------------------------------
// Testimonios
// ---------------------------------------------------------------------------

export async function listTestimonials(db: Db): Promise<Testimonial[]> {
  return db
    .select({
      text: testimonials.text,
      authorAlias: testimonials.authorAlias,
      isDemo: testimonials.isDemo,
    })
    .from(testimonials)
    .where(eq(testimonials.isPublished, true))
    .orderBy(asc(testimonials.sortOrder));
}

// ---------------------------------------------------------------------------
// Contacto
// ---------------------------------------------------------------------------

/** Guarda el mensaje con la fecha y versión del consentimiento. No se envía a nadie. */
export async function createContactMessage(db: Db, data: ContactData): Promise<void> {
  await db.insert(contactMessages).values({
    name: data.name,
    email: data.email,
    phone: data.phone ?? null,
    message: data.message,
    consentAt: new Date(),
    privacyVersion: PRIVACY_POLICY_VERSION,
  });
}
