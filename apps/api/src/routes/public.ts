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
import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/client";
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

/** Rutas de solo lectura del sitio público. */
export function publicRouter(db: Db): Router {
  const router = Router();
  const cached = publicCache(60);

  router.get("/center", cached, (_req, res) => {
    const body: CenterInfoResponse = {
      ...CENTER_INFO,
      timezone: CENTER_TIMEZONE,
      hours: [...CENTER_HOURS],
      privacyPolicyVersion: PRIVACY_POLICY_VERSION,
      disclaimer: PORTFOLIO_DISCLAIMER,
    };
    res.json(body);
  });

  router.get("/topics", cached, async (_req, res) => {
    res.json(await listTopics(db));
  });

  router.get("/therapists", cached, async (req, res) => {
    const filters = parseInput(therapistFiltersSchema, req.query);
    res.json(await listTherapists(db, filters));
  });

  router.get("/therapists/:slug", cached, async (req, res) => {
    const { slug } = parseInput(slugParams, req.params);
    const therapist = await getTherapistBySlug(db, slug);
    if (!therapist) throw new NotFoundError("Terapeuta no encontrado");
    res.json(therapist);
  });

  router.get("/blog/categories", cached, async (_req, res) => {
    res.json(await listBlogCategories(db));
  });

  router.get("/blog/posts", cached, async (req, res) => {
    const query = parseInput(blogListQuerySchema, req.query);
    res.json(await listBlogPosts(db, query));
  });

  router.get("/blog/posts/:slug", cached, async (req, res) => {
    const { slug } = parseInput(slugParams, req.params);
    const post = await getBlogPostBySlug(db, slug);
    if (!post) throw new NotFoundError("Artículo no encontrado");
    res.json(post);
  });

  router.get("/testimonials", cached, async (_req, res) => {
    res.json(await listTestimonials(db));
  });

  return router;
}
