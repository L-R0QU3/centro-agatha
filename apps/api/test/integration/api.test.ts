import {
  apiErrorSchema,
  blogCategorySchema,
  blogPostSchema,
  blogPostSummarySchema,
  centerInfoResponseSchema,
  paginatedSchema,
  testimonialSchema,
  therapistDetailSchema,
  therapistSummarySchema,
  topicSchema,
} from "@centro-agatha/shared";
import { eq } from "drizzle-orm";
import type { Express } from "express";
import pg from "pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp } from "../../src/app";
import { createDb, type Db } from "../../src/db/client";
import { blogPosts, contactMessages, therapists } from "../../src/db/schema";
import { seedDatabase } from "../../src/db/seed";
import { THERAPISTS } from "../../src/db/seed-data";
import { testDatabaseUrl } from "./test-db";

let pool: pg.Pool;
let db: Db;
let app: Express;

const makeApp = (contactLimit = 100) =>
  createApp({
    db,
    checkDb: async () => true,
    corsOrigins: ["http://localhost:5173"],
    contactRateLimit: { windowMs: 60_000, limit: contactLimit },
  });

beforeAll(async () => {
  pool = new pg.Pool({ connectionString: testDatabaseUrl() });
  db = createDb(pool);
  await seedDatabase(db);
  app = makeApp();
});

afterAll(async () => {
  await pool.end();
});

const slugsOf = (list: { slug: string }[]) => list.map((t) => t.slug).sort();

describe("GET /api/center", () => {
  it("devuelve los datos del centro con contacto ficticio y el aviso de portafolio", async () => {
    const res = await request(app).get("/api/center");
    expect(res.status).toBe(200);
    const body = centerInfoResponseSchema.parse(res.body);
    expect(body.email).toMatch(/\.demo$/);
    expect(body.disclaimer.es).toMatch(/no es el sitio oficial/);
    expect(body.hours).toHaveLength(6);
  });
});

describe("GET /api/topics", () => {
  it("lista los 11 temas en orden", async () => {
    const res = await request(app).get("/api/topics");
    const topics = z.array(topicSchema).parse(res.body);
    expect(topics).toHaveLength(11);
    expect(topics[0]?.slug).toBe("ansiedad-estres");
  });
});

describe("GET /api/therapists", () => {
  it("lista los 6 terapeutas con sus temas ordenados por relevancia", async () => {
    const res = await request(app).get("/api/therapists");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toMatch(/public/);

    const list = z.array(therapistSummarySchema).parse(res.body);
    expect(list).toHaveLength(6);
    expect(list[0]?.slug).toBe("camila-fuentealba"); // respeta sortOrder
    for (const t of list) {
      const weights = t.topics.map((topic) => topic.weight);
      expect(weights).toEqual([...weights].sort((a, b) => b - a));
    }
  });

  it("filtra por grupo etario", async () => {
    const res = await request(app).get("/api/therapists?ageGroup=child");
    expect(slugsOf(res.body)).toEqual(["camila-fuentealba"]);
  });

  it("combina filtros (adultos + online)", async () => {
    const res = await request(app).get("/api/therapists?ageGroup=adult&modality=online");
    const expected = THERAPISTS.filter(
      (t) => t.ageGroups.includes("adult") && t.modalities.includes("online"),
    ).map((t) => t.slug);
    expect(slugsOf(res.body)).toEqual(expected.sort());
  });

  it("filtra por tema", async () => {
    const res = await request(app).get("/api/therapists?topic=duelo-perdidas");
    expect(slugsOf(res.body)).toEqual(["daniela-orellana"]);
  });

  it("un tema inexistente devuelve lista vacía", async () => {
    const res = await request(app).get("/api/therapists?topic=no-existe");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("rechaza filtros inválidos con detalle del campo", async () => {
    const res = await request(app).get("/api/therapists?ageGroup=bebes");
    expect(res.status).toBe(400);
    const body = apiErrorSchema.parse(res.body);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.path).toBe("ageGroup");
  });

  it("oculta terapeutas inactivos del listado y del perfil", async () => {
    await db
      .update(therapists)
      .set({ isActive: false })
      .where(eq(therapists.slug, "felipe-carrasco"));
    try {
      const list = await request(app).get("/api/therapists");
      expect(slugsOf(list.body)).not.toContain("felipe-carrasco");
      const detail = await request(app).get("/api/therapists/felipe-carrasco");
      expect(detail.status).toBe(404);
    } finally {
      await db
        .update(therapists)
        .set({ isActive: true })
        .where(eq(therapists.slug, "felipe-carrasco"));
    }
  });
});

describe("GET /api/therapists/:slug", () => {
  it("devuelve el perfil con el horario semanal ordenado", async () => {
    const res = await request(app).get("/api/therapists/matias-errazuriz");
    expect(res.status).toBe(200);
    const t = therapistDetailSchema.parse(res.body);
    expect(t.fullName).toBe("Matías Errázuriz Vidal");
    expect(t.weeklyAvailability.length).toBeGreaterThan(0);
    const keys = t.weeklyAvailability.map((a) => `${a.weekday}-${a.start}`);
    expect(keys).toEqual([...keys].sort());
    expect(t.weeklyAvailability[0]?.start).toMatch(/^\d{2}:\d{2}$/);
  });

  it("404 si no existe", async () => {
    const res = await request(app).get("/api/therapists/no-existe");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("400 si el slug tiene caracteres inválidos", async () => {
    const res = await request(app).get("/api/therapists/Hola%20Mundo");
    expect(res.status).toBe(400);
  });
});

describe("Blog", () => {
  it("lista categorías con el conteo de artículos visibles", async () => {
    const res = await request(app).get("/api/blog/categories");
    const categories = z.array(blogCategorySchema).parse(res.body);
    expect(categories).toHaveLength(4);
    expect(categories.reduce((sum, c) => sum + c.postCount, 0)).toBe(6);
  });

  it("pagina los artículos, del más reciente al más antiguo", async () => {
    const page1 = paginatedSchema(blogPostSummarySchema).parse(
      (await request(app).get("/api/blog/posts?pageSize=4")).body,
    );
    expect(page1).toMatchObject({ page: 1, pageSize: 4, total: 6, totalPages: 2 });
    expect(page1.items).toHaveLength(4);
    const dates = page1.items.map((p) => p.publishedAt);
    expect(dates).toEqual([...dates].sort().reverse());
    // El listado no incluye el contenido completo
    expect(page1.items[0]).not.toHaveProperty("contentMd");

    const page2 = (await request(app).get("/api/blog/posts?pageSize=4&page=2")).body;
    expect(page2.items).toHaveLength(2);
  });

  it("filtra por categoría", async () => {
    const res = await request(app).get("/api/blog/posts?category=crianza-familia");
    expect(res.body.total).toBe(2);
    expect(
      res.body.items.every(
        (p: { category: { slug: string } }) => p.category.slug === "crianza-familia",
      ),
    ).toBe(true);
  });

  it("no muestra borradores ni artículos programados a futuro", async () => {
    await db.insert(blogPosts).values([
      { slug: "borrador", title: "Borrador", excerpt: "x", contentMd: "x", status: "draft" },
      {
        slug: "futuro",
        title: "Futuro",
        excerpt: "x",
        contentMd: "x",
        status: "published",
        publishedAt: new Date(Date.now() + 7 * 86_400_000),
      },
    ]);
    try {
      const res = await request(app).get("/api/blog/posts?pageSize=24");
      expect(res.body.total).toBe(6);
      expect((await request(app).get("/api/blog/posts/borrador")).status).toBe(404);
      expect((await request(app).get("/api/blog/posts/futuro")).status).toBe(404);
    } finally {
      await db.delete(blogPosts).where(eq(blogPosts.slug, "borrador"));
      await db.delete(blogPosts).where(eq(blogPosts.slug, "futuro"));
    }
  });

  it("devuelve un artículo completo con autor y categoría", async () => {
    const res = await request(app).get("/api/blog/posts/como-saber-si-necesito-terapia");
    const post = blogPostSchema.parse(res.body);
    expect(post.contentMd).toMatch(/Artículo de demostración/);
    expect(post.author?.slug).toBe("daniela-orellana");
    expect(post.category?.slug).toBe("primeros-pasos");
  });

  it("valida la paginación", async () => {
    expect((await request(app).get("/api/blog/posts?pageSize=999")).status).toBe(400);
    expect((await request(app).get("/api/blog/posts?page=0")).status).toBe(400);
  });
});

describe("GET /api/testimonials", () => {
  it("devuelve los testimonios publicados, marcados como demo", async () => {
    const res = await request(app).get("/api/testimonials");
    const list = z.array(testimonialSchema).parse(res.body);
    expect(list).toHaveLength(4);
    expect(list.every((t) => t.isDemo)).toBe(true);
  });
});

describe("POST /api/contact", () => {
  const valid = {
    name: "Persona de Prueba",
    email: "Prueba@Ejemplo.demo",
    phone: "+56 9 1111 2222",
    message: "Hola, quisiera información sobre la atención online.",
    consent: true,
  };

  beforeEach(async () => {
    await db.delete(contactMessages);
  });

  it("guarda el mensaje normalizado con la fecha y versión del consentimiento", async () => {
    const res = await request(app).post("/api/contact").send(valid);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true });
    expect(res.headers["cache-control"]).toBe("no-store");

    const rows = await db.select().from(contactMessages);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      email: "prueba@ejemplo.demo",
      phone: "+56911112222",
      privacyVersion: "2026-12",
    });
    expect(rows[0]?.consentAt).toBeInstanceOf(Date);
  });

  it("rechaza el envío sin consentimiento", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({ ...valid, consent: false });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("consent");
    expect(await db.select().from(contactMessages)).toHaveLength(0);
  });

  it("ignora en silencio a los bots que rellenan el campo trampa", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({ ...valid, website: "http://spam.example" });
    expect(res.status).toBe(201);
    expect(await db.select().from(contactMessages)).toHaveLength(0);
  });

  it("no acepta campos con tipos incorrectos", async () => {
    const res = await request(app).post("/api/contact").send({ name: 123 });
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBeGreaterThan(1);
  });

  it("limita la cantidad de envíos por IP (429)", async () => {
    const limited = makeApp(2);
    expect((await request(limited).post("/api/contact").send(valid)).status).toBe(201);
    expect((await request(limited).post("/api/contact").send(valid)).status).toBe(201);
    const third = await request(limited).post("/api/contact").send(valid);
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe("RATE_LIMITED");
    expect(await db.select().from(contactMessages)).toHaveLength(2);
  });

  it("rechaza cuerpos demasiado grandes (413)", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({ ...valid, message: "x".repeat(200_000) });
    expect(res.status).toBe(413);
  });
});
