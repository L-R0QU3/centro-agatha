import { CENTER_HOURS, isWithinOpeningHours, type Weekday } from "@centro-agatha/shared";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "../src/db/client";
import {
  appointments,
  availabilityRules,
  blogPosts,
  therapists,
  therapistTopics,
  topics,
} from "../src/db/schema";
import { buildSeed, seedD1, sqlLiteral, validateSeedAvailability } from "../src/db/seed";
import { createTestD1 } from "./d1";

const NOW = new Date("2026-12-14T15:00:00Z");

let d1: D1Database;
let db: Db;
let dispose: () => Promise<void>;

beforeAll(async () => {
  ({ db: d1, dispose } = await createTestD1());
  db = createDb(d1);
});

afterAll(async () => {
  await dispose();
});

/** Mensaje de error completo (D1 envuelve el error de SQLite, Drizzle a veces en `cause`). */
function errorText(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;
  while (current instanceof Error) {
    parts.push(current.message);
    current = current.cause;
  }
  return parts.join(" | ");
}

async function expectDbError(promise: Promise<unknown>, pattern: RegExp): Promise<void> {
  try {
    await promise;
  } catch (error) {
    expect(errorText(error)).toMatch(pattern);
    return;
  }
  throw new Error(`Se esperaba un error que coincidiera con ${pattern}, pero la consulta funcionó`);
}

const count = async (table: string) => {
  const row = await d1.prepare(`SELECT count(*) AS n FROM ${table}`).first<{ n: number }>();
  return row?.n ?? 0;
};

describe("seed de demostración", () => {
  beforeEach(async () => {
    await seedD1(d1, NOW);
  });

  it("carga los 6 terapeutas ficticios, marcados como demo", async () => {
    const rows = await db.select().from(therapists);
    expect(rows).toHaveLength(6);
    expect(rows.every((t) => t.isDemo)).toBe(true);
    expect(rows.filter((t) => t.isSupervisor)).toHaveLength(1);
  });

  it("guarda y lee los arreglos JSON como arreglos de verdad", async () => {
    const [camila] = await db
      .select()
      .from(therapists)
      .where(eq(therapists.slug, "camila-fuentealba"));
    expect(camila?.ageGroups).toEqual(["child", "teen"]);
    expect(camila?.modalities).toEqual(["presential"]);
    expect(camila?.languages).toEqual(["es"]);
  });

  it("cubre niños, adolescentes y adultos, y ambas modalidades", async () => {
    const rows = await db.select().from(therapists);
    expect(new Set(rows.flatMap((t) => t.ageGroups))).toEqual(new Set(["child", "teen", "adult"]));
    expect(new Set(rows.flatMap((t) => t.modalities))).toEqual(new Set(["online", "presential"]));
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
    expect(rules).toHaveLength(24);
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
    expect(appts.every((a) => a.startsAt > NOW)).toBe(true);
  });

  it("es idempotente: ejecutarlo dos veces no duplica datos", async () => {
    await seedD1(d1, NOW);
    expect(await count("therapists")).toBe(6);
    expect(await count("topics")).toBe(11);
    expect(await count("testimonials")).toBe(4);
    expect(await count("appointments")).toBe(3);
  });

  it("no toca los mensajes de contacto", async () => {
    await d1
      .prepare(
        "INSERT INTO contact_messages (name, email, message, consent_at, privacy_version) VALUES ('A', 'a@a.demo', 'hola hola hola', 0, 'v')",
      )
      .run();
    await seedD1(d1, NOW);
    expect(await count("contact_messages")).toBe(1);
    await d1.prepare("DELETE FROM contact_messages").run();
  });
});

describe("SQL generado por el seed", () => {
  it("escapa comillas y convierte tipos correctamente", () => {
    expect(sqlLiteral("O'Higgins")).toBe("'O''Higgins'");
    expect(sqlLiteral(null)).toBe("NULL");
    expect(sqlLiteral(true)).toBe("1");
    expect(sqlLiteral(["child", "teen"])).toBe(`'["child","teen"]'`);
    expect(sqlLiteral(new Date(1000))).toBe("1000");
    expect(() => sqlLiteral(Number.NaN)).toThrow();
  });

  it("produce el mismo resumen que se muestra al sembrar", () => {
    expect(buildSeed(NOW).summary).toMatchObject({
      therapists: 6,
      availabilityRules: 24,
      blogPosts: 6,
    });
  });
});

describe("reglas de integridad de la agenda", () => {
  const therapistId = "th-felipe-carrasco";
  const base = {
    therapistId,
    modality: "online" as const,
    patientName: "Paciente Test",
    patientEmail: "test@ejemplo.demo",
    patientPhone: "+56900000009",
    consentAt: new Date(),
    privacyVersion: "test",
  };
  const at = (iso: string) => new Date(iso);

  beforeEach(async () => {
    await seedD1(d1, NOW);
    await db.delete(appointments);
  });

  it("impide dos citas activas con el mismo inicio (doble reserva)", async () => {
    await db.insert(appointments).values({
      ...base,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    await expectDbError(
      db.insert(appointments).values({
        ...base,
        startsAt: at("2027-01-04T11:00:00Z"),
        endsAt: at("2027-01-04T11:50:00Z"),
      }),
      /APPOINTMENT_OVERLAP|UNIQUE/,
    );
  });

  it("impide citas que se solapan aunque empiecen a distinta hora", async () => {
    await db.insert(appointments).values({
      ...base,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    await expectDbError(
      db.insert(appointments).values({
        ...base,
        startsAt: at("2027-01-04T11:30:00Z"),
        endsAt: at("2027-01-04T12:20:00Z"),
      }),
      /APPOINTMENT_OVERLAP/,
    );
  });

  it("también impide mover una cita existente encima de otra", async () => {
    await db.insert(appointments).values({
      ...base,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    const [second] = await db
      .insert(appointments)
      .values({ ...base, startsAt: at("2027-01-04T13:00:00Z"), endsAt: at("2027-01-04T13:50:00Z") })
      .returning();
    await expectDbError(
      db
        .update(appointments)
        .set({ startsAt: at("2027-01-04T11:20:00Z"), endsAt: at("2027-01-04T12:10:00Z") })
        .where(eq(appointments.id, second!.id)),
      /APPOINTMENT_OVERLAP/,
    );
  });

  it("permite citas consecutivas (una termina justo cuando empieza la otra)", async () => {
    await db.insert(appointments).values({
      ...base,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    await expect(
      db.insert(appointments).values({
        ...base,
        startsAt: at("2027-01-04T11:50:00Z"),
        endsAt: at("2027-01-04T12:40:00Z"),
      }),
    ).resolves.toBeDefined();
  });

  it("una cita cancelada libera el bloque", async () => {
    const [first] = await db
      .insert(appointments)
      .values({ ...base, startsAt: at("2027-01-04T11:00:00Z"), endsAt: at("2027-01-04T11:50:00Z") })
      .returning();
    await db
      .update(appointments)
      .set({ status: "cancelled", cancelledAt: new Date() })
      .where(eq(appointments.id, first!.id));

    await expect(
      db.insert(appointments).values({
        ...base,
        startsAt: at("2027-01-04T11:00:00Z"),
        endsAt: at("2027-01-04T11:50:00Z"),
      }),
    ).resolves.toBeDefined();
  });

  it("otro terapeuta sí puede atender en el mismo horario", async () => {
    await db.insert(appointments).values({
      ...base,
      startsAt: at("2027-01-04T12:00:00Z"),
      endsAt: at("2027-01-04T12:50:00Z"),
    });
    await expect(
      db.insert(appointments).values({
        ...base,
        therapistId: "th-daniela-orellana",
        startsAt: at("2027-01-04T12:00:00Z"),
        endsAt: at("2027-01-04T12:50:00Z"),
      }),
    ).resolves.toBeDefined();
  });

  it("rechaza una cita que termina antes de empezar", async () => {
    await expectDbError(
      db.insert(appointments).values({
        ...base,
        startsAt: at("2027-01-04T12:00:00Z"),
        endsAt: at("2027-01-04T11:00:00Z"),
      }),
      /CHECK constraint failed/,
    );
  });

  it("rechaza estados o modalidades fuera del enum", async () => {
    await expectDbError(
      d1
        .prepare(
          `INSERT INTO appointments (therapist_id, starts_at, ends_at, modality, status, patient_name, patient_email, patient_phone, consent_at, privacy_version)
           VALUES ('${therapistId}', 1, 2, 'telepatia', 'pending', 'x', 'x', '1', 0, 'v')`,
        )
        .run(),
      /CHECK constraint failed/,
    );
  });

  it("no permite borrar un terapeuta que tiene citas (clave foránea)", async () => {
    await db.insert(appointments).values({
      ...base,
      startsAt: at("2027-01-04T11:00:00Z"),
      endsAt: at("2027-01-04T11:50:00Z"),
    });
    await expectDbError(
      db.delete(therapists).where(eq(therapists.id, therapistId)),
      /FOREIGN KEY constraint failed/,
    );
  });
});

describe("otras restricciones", () => {
  beforeEach(async () => {
    await seedD1(d1, NOW);
  });

  it("un artículo publicado debe tener fecha de publicación", async () => {
    await expectDbError(
      db.insert(blogPosts).values({
        slug: "sin-fecha",
        title: "Sin fecha",
        excerpt: "x",
        contentMd: "x",
        status: "published",
        publishedAt: null,
      }),
      /CHECK constraint failed/,
    );
  });

  it("el peso de un tema debe estar entre 1 y 3", async () => {
    const [topic] = await db
      .insert(topics)
      .values({ slug: "tema-test", nameEs: "Test", nameEn: "Test" })
      .returning();
    await expectDbError(
      db
        .insert(therapistTopics)
        .values({ therapistId: "th-felipe-carrasco", topicId: topic!.id, weight: 5 }),
      /CHECK constraint failed/,
    );
  });

  it("los bloques de disponibilidad deben tener inicio menor que término y formato HH:MM", async () => {
    const base = { therapistId: "th-felipe-carrasco", weekday: 1 };
    await expectDbError(
      db.insert(availabilityRules).values({ ...base, startTime: "12:00", endTime: "10:00" }),
      /CHECK constraint failed/,
    );
    await expectDbError(
      db.insert(availabilityRules).values({ ...base, startTime: "9:00", endTime: "10:00" }),
      /CHECK constraint failed/,
    );
  });

  it("los grupos etarios y modalidades deben ser valores conocidos (triggers)", async () => {
    await expectDbError(
      db
        .update(therapists)
        .set({ ageGroups: ["bebes" as never] })
        .where(eq(therapists.slug, "felipe-carrasco")),
      /INVALID_AGE_GROUP/,
    );
    await expectDbError(
      db.update(therapists).set({ modalities: [] }).where(eq(therapists.slug, "felipe-carrasco")),
      /CHECK constraint failed/,
    );
  });

  it("D1 tiene las claves foráneas activadas", async () => {
    const row = await db.get<{ foreign_keys: number }>(sql`PRAGMA foreign_keys`);
    expect(row?.foreign_keys).toBe(1);
  });
});
