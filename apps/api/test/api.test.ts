import {
  apiErrorSchema,
  blogCategorySchema,
  blogPostSchema,
  blogPostSummarySchema,
  centerInfoResponseSchema,
  healthResponseSchema,
  paginatedSchema,
  testimonialSchema,
  therapistDetailSchema,
  therapistSummarySchema,
  topicSchema,
} from "@centro-agatha/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { blogPosts, contactMessages, therapists } from "../src/db/schema";
import { seedD1 } from "../src/db/seed";
import { THERAPISTS } from "../src/db/seed-data";
import { createTestContext } from "./helpers";
import { fakeLimiter } from "./d1";

let ctx: Awaited<ReturnType<typeof createTestContext>>;

beforeAll(async () => {
  ctx = await createTestContext();
  await seedD1(ctx.d1);
});

afterAll(async () => {
  await ctx.dispose();
});

const get = async (path: string) => {
  const res = await ctx.request(path);
  return { res, body: (await res.json()) as unknown };
};
const slugsOf = (list: unknown) => (list as { slug: string }[]).map((t) => t.slug).sort();

describe("GET /api/health", () => {
  it("responde ok con la base de datos arriba", async () => {
    const { res, body } = await get("/api/health");
    expect(res.status).toBe(200);
    const health = healthResponseSchema.parse(body);
    expect(health).toMatchObject({ status: "ok", db: "up" });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("incluye cabeceras de seguridad", async () => {
    const { res } = await get("/api/health");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
  });

  it("responde 503 si la base de datos no responde", async () => {
    const broken = {
      prepare: () => {
        throw new Error("D1 caído");
      },
    } as unknown as D1Database;
    const res = await ctx.app.request("/api/health", undefined, { DB: broken });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ status: "degraded", db: "down" });
  });
});

describe("errores genéricos", () => {
  it("una ruta desconocida devuelve 404 en JSON", async () => {
    const { res, body } = await get("/api/no-existe");
    expect(res.status).toBe(404);
    expect(apiErrorSchema.parse(body).error.code).toBe("NOT_FOUND");
  });

  it("un JSON mal formado devuelve 400", async () => {
    const res = await ctx.postJson("/api/contact", "{malo");
    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("INVALID_JSON");
  });

  it("un cuerpo de más de 100 kB devuelve 413", async () => {
    const res = await ctx.postJson("/api/contact", { message: "x".repeat(200_000) });
    expect(res.status).toBe(413);
  });
});

describe("GET /api/center", () => {
  it("devuelve los datos del centro con contacto ficticio y el aviso de portafolio", async () => {
    const { res, body } = await get("/api/center");
    expect(res.status).toBe(200);
    const center = centerInfoResponseSchema.parse(body);
    expect(center.email).toMatch(/\.demo$/);
    expect(center.disclaimer.es).toMatch(/no es el sitio oficial/);
    expect(center.hours).toHaveLength(6);
  });
});

describe("GET /api/topics", () => {
  it("lista los 11 temas en orden", async () => {
    const topics = z.array(topicSchema).parse((await get("/api/topics")).body);
    expect(topics).toHaveLength(11);
    expect(topics[0]?.slug).toBe("ansiedad-estres");
  });
});

describe("GET /api/therapists", () => {
  it("lista los 6 terapeutas con sus temas ordenados por relevancia", async () => {
    const { res, body } = await get("/api/therapists");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toMatch(/public/);

    const list = z.array(therapistSummarySchema).parse(body);
    expect(list).toHaveLength(6);
    expect(list[0]?.slug).toBe("camila-fuentealba");
    expect(list[0]?.title.en).toBe("Child and adolescent psychologist");
    for (const t of list) {
      const weights = t.topics.map((topic) => topic.weight);
      expect(weights).toEqual([...weights].sort((a, b) => b - a));
    }
  });

  it("filtra por grupo etario", async () => {
    expect(slugsOf((await get("/api/therapists?ageGroup=child")).body)).toEqual([
      "camila-fuentealba",
    ]);
  });

  it("combina filtros (adultos + online)", async () => {
    const expected = THERAPISTS.filter(
      (t) => t.ageGroups.includes("adult") && t.modalities.includes("online"),
    )
      .map((t) => t.slug)
      .sort();
    expect(slugsOf((await get("/api/therapists?ageGroup=adult&modality=online")).body)).toEqual(
      expected,
    );
  });

  it("filtra por tema", async () => {
    expect(slugsOf((await get("/api/therapists?topic=duelo-perdidas")).body)).toEqual([
      "daniela-orellana",
    ]);
  });

  it("un tema inexistente devuelve lista vacía", async () => {
    const { res, body } = await get("/api/therapists?topic=no-existe");
    expect(res.status).toBe(200);
    expect(body).toEqual([]);
  });

  it("rechaza filtros inválidos con detalle del campo", async () => {
    const { res, body } = await get("/api/therapists?ageGroup=bebes");
    expect(res.status).toBe(400);
    const error = apiErrorSchema.parse(body).error;
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details?.[0]?.path).toBe("ageGroup");
  });

  it("oculta terapeutas inactivos del listado y del perfil", async () => {
    await ctx.db
      .update(therapists)
      .set({ isActive: false })
      .where(eq(therapists.slug, "felipe-carrasco"));
    try {
      expect(slugsOf((await get("/api/therapists")).body)).not.toContain("felipe-carrasco");
      expect((await get("/api/therapists/felipe-carrasco")).res.status).toBe(404);
    } finally {
      await ctx.db
        .update(therapists)
        .set({ isActive: true })
        .where(eq(therapists.slug, "felipe-carrasco"));
    }
  });
});

describe("GET /api/therapists/:slug", () => {
  it("devuelve el perfil bilingüe con el horario semanal ordenado", async () => {
    const { res, body } = await get("/api/therapists/matias-errazuriz");
    expect(res.status).toBe(200);
    const t = therapistDetailSchema.parse(body);
    expect(t.fullName).toBe("Matías Errázuriz Vidal");
    expect(t.approach.es).toBeTruthy();
    expect(t.approach.en).toBeTruthy();
    const keys = t.weeklyAvailability.map((a) => `${a.weekday}-${a.start}`);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys).toEqual([...keys].sort());
  });

  it("404 si no existe", async () => {
    const { res, body } = await get("/api/therapists/no-existe");
    expect(res.status).toBe(404);
    expect(apiErrorSchema.parse(body).error.code).toBe("NOT_FOUND");
  });

  it("400 si el slug tiene caracteres inválidos", async () => {
    expect((await get("/api/therapists/Hola%20Mundo")).res.status).toBe(400);
  });
});

describe("Blog", () => {
  it("lista categorías con el conteo de artículos visibles", async () => {
    const categories = z.array(blogCategorySchema).parse((await get("/api/blog/categories")).body);
    expect(categories).toHaveLength(4);
    expect(categories.reduce((sum, c) => sum + c.postCount, 0)).toBe(6);
  });

  it("pagina los artículos, del más reciente al más antiguo", async () => {
    const page1 = paginatedSchema(blogPostSummarySchema).parse(
      (await get("/api/blog/posts?pageSize=4")).body,
    );
    expect(page1).toMatchObject({ page: 1, pageSize: 4, total: 6, totalPages: 2 });
    expect(page1.items).toHaveLength(4);
    const dates = page1.items.map((p) => p.publishedAt);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(page1.items[0]).not.toHaveProperty("contentMd");

    const page2 = (await get("/api/blog/posts?pageSize=4&page=2")).body as { items: unknown[] };
    expect(page2.items).toHaveLength(2);
  });

  it("filtra por categoría", async () => {
    const body = (await get("/api/blog/posts?category=crianza-familia")).body as {
      total: number;
      items: { category: { slug: string } }[];
    };
    expect(body.total).toBe(2);
    expect(body.items.every((p) => p.category.slug === "crianza-familia")).toBe(true);
  });

  it("no muestra borradores ni artículos programados a futuro", async () => {
    await ctx.db.insert(blogPosts).values([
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
      expect(((await get("/api/blog/posts?pageSize=24")).body as { total: number }).total).toBe(6);
      expect((await get("/api/blog/posts/borrador")).res.status).toBe(404);
      expect((await get("/api/blog/posts/futuro")).res.status).toBe(404);
    } finally {
      await ctx.db.delete(blogPosts).where(eq(blogPosts.slug, "borrador"));
      await ctx.db.delete(blogPosts).where(eq(blogPosts.slug, "futuro"));
    }
  });

  it("devuelve un artículo completo con autor y categoría", async () => {
    const post = blogPostSchema.parse(
      (await get("/api/blog/posts/como-saber-si-necesito-terapia")).body,
    );
    expect(post.contentMd).toMatch(/Artículo de demostración/);
    expect(post.author?.slug).toBe("daniela-orellana");
    expect(post.category?.slug).toBe("primeros-pasos");
  });

  it("valida la paginación", async () => {
    expect((await get("/api/blog/posts?pageSize=999")).res.status).toBe(400);
    expect((await get("/api/blog/posts?page=0")).res.status).toBe(400);
  });
});

describe("GET /api/testimonials", () => {
  it("devuelve los testimonios publicados, marcados como demo", async () => {
    const list = z.array(testimonialSchema).parse((await get("/api/testimonials")).body);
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
    await ctx.db.delete(contactMessages);
  });

  it("guarda el mensaje normalizado con la fecha y versión del consentimiento", async () => {
    const res = await ctx.postJson("/api/contact", valid);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("cache-control")).toBe("no-store");

    const rows = await ctx.db.select().from(contactMessages);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      email: "prueba@ejemplo.demo",
      phone: "+56911112222",
      privacyVersion: "2026-12",
    });
    expect(rows[0]?.consentAt).toBeInstanceOf(Date);
  });

  it("rechaza el envío sin consentimiento", async () => {
    const res = await ctx.postJson("/api/contact", { ...valid, consent: false });
    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await res.json()).error.details?.[0]?.path).toBe("consent");
    expect(await ctx.db.select().from(contactMessages)).toHaveLength(0);
  });

  it("ignora en silencio a los bots que rellenan el campo trampa", async () => {
    const res = await ctx.postJson("/api/contact", { ...valid, website: "http://spam.example" });
    expect(res.status).toBe(201);
    expect(await ctx.db.select().from(contactMessages)).toHaveLength(0);
  });

  it("no acepta campos con tipos incorrectos", async () => {
    const res = await ctx.postJson("/api/contact", { name: 123 });
    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await res.json()).error.details?.length).toBeGreaterThan(1);
  });

  it("limita la cantidad de envíos por IP (429)", async () => {
    const env = { ...ctx.env, CONTACT_LIMITER: fakeLimiter(2) };
    const send = () =>
      ctx.app.request(
        "/api/contact",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "cf-connecting-ip": "203.0.113.7" },
          body: JSON.stringify(valid),
        },
        env,
      );
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    const third = await send();
    expect(third.status).toBe(429);
    expect(apiErrorSchema.parse(await third.json()).error.code).toBe("RATE_LIMITED");
    expect(await ctx.db.select().from(contactMessages)).toHaveLength(2);
  });
});
