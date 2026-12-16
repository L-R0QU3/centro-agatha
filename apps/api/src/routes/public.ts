import {
  blogListQuerySchema,
  CENTER_HOURS,
  CENTER_INFO,
  CENTER_TIMEZONE,
  type CenterInfoResponse,
  PORTFOLIO_DISCLAIMER,
  PRIVACY_POLICY_VERSION,
  therapistFiltersSchema,
} from "@centro-agatha/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { publicCache } from "../lib/cache";
import { NotFoundError } from "../lib/errors";
import { parseInput } from "../lib/validate";
import {
  getBlogPostBySlug,
  listBlogCategories,
  listBlogPosts,
  listTestimonials,
  listTopics,
} from "../services/content";
import { getTherapistBySlug, listTherapists } from "../services/therapists";

const slugParams = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, "Slug inválido")
    .max(120),
});

const cached = publicCache(60);

/** Rutas de solo lectura del sitio público. */
export const publicRoutes = new Hono<AppEnv>()
  .get("/center", cached, (c) => {
    const body: CenterInfoResponse = {
      ...CENTER_INFO,
      timezone: CENTER_TIMEZONE,
      hours: [...CENTER_HOURS],
      privacyPolicyVersion: PRIVACY_POLICY_VERSION,
      disclaimer: PORTFOLIO_DISCLAIMER,
    };
    return c.json(body);
  })
  .get("/topics", cached, async (c) => c.json(await listTopics(c.var.db)))
  .get("/therapists", cached, async (c) => {
    const filters = parseInput(therapistFiltersSchema, c.req.query());
    return c.json(await listTherapists(c.var.db, filters));
  })
  .get("/therapists/:slug", cached, async (c) => {
    const { slug } = parseInput(slugParams, c.req.param());
    const therapist = await getTherapistBySlug(c.var.db, slug);
    if (!therapist) throw new NotFoundError("Terapeuta no encontrado");
    return c.json(therapist);
  })
  .get("/blog/categories", cached, async (c) => c.json(await listBlogCategories(c.var.db)))
  .get("/blog/posts", cached, async (c) => {
    const query = parseInput(blogListQuerySchema, c.req.query());
    return c.json(await listBlogPosts(c.var.db, query));
  })
  .get("/blog/posts/:slug", cached, async (c) => {
    const { slug } = parseInput(slugParams, c.req.param());
    const post = await getBlogPostBySlug(c.var.db, slug);
    if (!post) throw new NotFoundError("Artículo no encontrado");
    return c.json(post);
  })
  .get("/testimonials", cached, async (c) => c.json(await listTestimonials(c.var.db)));
