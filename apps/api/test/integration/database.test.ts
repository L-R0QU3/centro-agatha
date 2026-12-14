import { CENTER_HOURS, isWithinOpeningHours, type Weekday } from "@centro-agatha/shared";
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "../../src/db/client";
import {
  appointments,
  availabilityRules,
  blogPosts,
  therapists,
  therapistTopics,
  topics,
} from "../../src/db/schema";
import { seedDatabase, validateSeedAvailability } from "../../src/db/seed";
import { testDatabaseUrl } from "./test-db";

let pool: pg.Pool;
let db: Db;

beforeAll(() => {
  pool = new pg.Pool({ connectionString: testDatabaseUrl() });
  db = createDb(pool);
});

afterAll(async () => {
  await pool.end();
});

/** Código de error de PostgreSQL (Drizzle puede envolver el error original en `cause`). */
function pgCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e.code ?? e.cause?.code;
}

async function expectPgError(promise: Promise<unknown>, code: string): Promise<void> {
  try {
    await promise;
  } catch (error) {
    expect(pgCode(error)).toBe(code);
    return;
  }
  throw new Error(`Se esperaba el error de PostgreSQL ${code}, pero la consulta funcionó`);
}

const count = async (table: string) => {
  const result = await db.execute<{ n: number }>(
    sql.raw(`SELECT count(*)::int AS n FROM ${table}`),
  );
  return result.rows[0]?.n ?? 0;
};

describe("seed de demostración", () => {
  beforeEach(async () => {
    await seedDatabase(db, new Date("2026-12-14T15:00:00Z"));
  });

  it("carga los 6 terapeutas ficticios, marcados como demo", async () => {
    const rows = await db.select().from(therapists);
    expect(rows).toHaveLength(6);
    expect(rows.every((t) => t.isDemo)).toBe(true);
    expect(rows.filter((t) => t.isSupervisor)).toHaveLength(1);
  });

  it("cubre niños, adolescentes y adultos, y ambas modalidades", async () => {
    const rows = await db.select().from(therapists);
    const ageGroups = new Set(rows.flatMap((t) => t.ageGroups));
    const modalities = new Set(rows.flatMap((t) => t.modalities));
    expect(ageGroups).toEqual(new Set(["child", "teen", "adult"]));
    expect(modalities).toEqual(new Set(["online", "presential"]));
  });

  it("cada terapeuta tiene al menos un tema y un bloque de disponibilidad", async () => {
    const rows = await db.query.therapists.findMany({
      with: { topics: true, availabilityRules: true },
    });
    for (const t of rows) {
      expect(t.topics.length, t.slug).toBeGreaterThan(0);
      expect(t.availabilityRules.length, t.slug).toBeGreaterThan(0);
    }
  });

  it("toda la disponibilidad cae dentro del horario del centro", async () => {
    const rules = await db.select().from(availabilityRules);
    for (const r of rules) {
      expect(
        isWithinOpeningHours(r.weekday as Weekday, r.startTime, r.endTime, CENTER_HOURS),
        `${r.weekday} ${r.startTime}-${r.endTime}`,
      ).toBe(true);
    }
    expect(() => validateSeedAvailability()).not.toThrow();
  });

  it("publica 6 artículos demo y crea 3 citas de ejemplo en el futuro", async () => {
    const posts = await db.select().from(blogPosts);
    expect(posts).toHaveLength(6);
    expect(posts.every((p) => p.status === "published" && p.isDemo)).toBe(true);

    const appts = await db.select().from(appointments);
    expect(appts).toHaveLength(3);
    expect(appts.every((a) => a.startsAt > new Date("2026-12-14T15:00:00Z"))).toBe(true);
  });

  it("es idempotente: ejecutarlo dos veces no duplica datos", async () => {
    await seedDatabase(db, new Date("2026-12-14T15:00:00Z"));
    expect(await count("therapists")).toBe(6);
    expect(await count("topics")).toBe(11);
    expect(await count("testimonials")).toBe(4);
    expect(await count("appointments")).toBe(3);
  });
});

describe("reglas de integridad de la agenda", () => {
  let therapistId: string;
  const base = {
    modality: "online" as const,
    patientName: "Paciente Test",
    patientEmail: "test@ejemplo.demo",
    patientPhone: "+56900000009",
    consentAt: new Date(),
    privacyVersion: "test",
  };
  const at = (iso: string) => new Date(iso);

  beforeEach(async () => {
    await seedDatabase(db, new Date("2026-12-14T15:00:00Z"));
    await db.delete(appointments);
    const [row] = await db.select().from(therapists).where(eq(therapists.slug, "felipe-carrasco"));
    therapistId = row!.id;
  });

  it("impide dos citas activas con el mismo inicio (doble reserva)", async () => {
    await db.insert(appointments).values({
      ...base,
      therapistId,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    // Puede saltar el índice único (23505) o la exclusión (23P01): ambas protegen el caso.
    const attempt = db.insert(appointments).values({
      ...base,
      therapistId,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    await expect(attempt).rejects.toSatisfy((e: unknown) =>
      ["23505", "23P01"].includes(pgCode(e) ?? ""),
    );
  });

  it("impide citas que se solapan aunque empiecen a distinta hora", async () => {
    await db.insert(appointments).values({
      ...base,
      therapistId,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    await expectPgError(
      db.insert(appointments).values({
        ...base,
        therapistId,
        startsAt: at("2027-01-04T11:30:00Z"),
        endsAt: at("2027-01-04T12:20:00Z"),
      }),
      "23P01",
    );
  });

  it("permite citas consecutivas (una termina justo cuando empieza la otra)", async () => {
    await db.insert(appointments).values({
      ...base,
      therapistId,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    await expect(
      db.insert(appointments).values({
        ...base,
        therapistId,
        startsAt: at("2027-01-04T11:50:00Z"),
        endsAt: at("2027-01-04T12:40:00Z"),
      }),
    ).resolves.toBeDefined();
  });

  it("una cita cancelada libera el bloque", async () => {
    const [first] = await db
      .insert(appointments)
      .values({
        ...base,
        therapistId,
        startsAt: at("2027-01-04T11:00:00Z"),
        endsAt: at("2027-01-04T11:50:00Z"),
      })
      .returning();
    await db
      .update(appointments)
      .set({ status: "cancelled", cancelledAt: new Date() })
      .where(eq(appointments.id, first!.id));

    await expect(
      db.insert(appointments).values({
        ...base,
        therapistId,
        startsAt: at("2027-01-04T11:00:00Z"),
        endsAt: at("2027-01-04T11:50:00Z"),
      }),
    ).resolves.toBeDefined();
  });

  it("otro terapeuta sí puede atender en el mismo horario", async () => {
    const [other] = await db
      .select()
      .from(therapists)
      .where(eq(therapists.slug, "daniela-orellana"));
    await db.insert(appointments).values({
      ...base,
      therapistId,
      startsAt: at("2027-01-04T12:00:00Z"),
      endsAt: at("2027-01-04T12:50:00Z"),
    });
    await expect(
      db.insert(appointments).values({
        ...base,
        therapistId: other!.id,
        startsAt: at("2027-01-04T12:00:00Z"),
        endsAt: at("2027-01-04T12:50:00Z"),
      }),
    ).resolves.toBeDefined();
  });

  it("rechaza una cita que termina antes de empezar", async () => {
    await expectPgError(
      db.insert(appointments).values({
        ...base,
        therapistId,
        startsAt: at("2027-01-04T12:00:00Z"),
        endsAt: at("2027-01-04T11:00:00Z"),
      }),
      "23514",
    );
  });

  it("no permite borrar un terapeuta que tiene citas", async () => {
    await db.insert(appointments).values({
      ...base,
      therapistId,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    await expectPgError(db.delete(therapists).where(eq(therapists.id, therapistId)), "23503");
  });
});

describe("otras restricciones", () => {
  beforeEach(async () => {
    await seedDatabase(db, new Date("2026-12-14T15:00:00Z"));
  });

  it("un artículo publicado debe tener fecha de publicación", async () => {
    await expectPgError(
      db.insert(blogPosts).values({
        slug: "sin-fecha",
        title: "Sin fecha",
        excerpt: "x",
        contentMd: "x",
        status: "published",
        publishedAt: null,
      }),
      "23514",
    );
  });

  it("el peso de un tema debe estar entre 1 y 3", async () => {
    const [t] = await db.select().from(therapists).limit(1);
    const [topic] = await db
      .insert(topics)
      .values({ slug: "tema-test", nameEs: "Test", nameEn: "Test" })
      .returning();
    await expectPgError(
      db.insert(therapistTopics).values({ therapistId: t!.id, topicId: topic!.id, weight: 5 }),
      "23514",
    );
  });

  it("los bloques de disponibilidad deben tener inicio menor que término", async () => {
    const [t] = await db.select().from(therapists).limit(1);
    await expectPgError(
      db.insert(availabilityRules).values({
        therapistId: t!.id,
        weekday: 1,
        startTime: "12:00",
        endTime: "10:00",
      }),
      "23514",
    );
  });
});
