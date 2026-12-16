import {
  apiErrorSchema,
  appointmentResponseSchema,
  matchResponseSchema,
  slotsResponseSchema,
  toZonedParts,
} from "@centro-agatha/shared";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { appointments, therapists } from "../src/db/schema";
import { seedD1 } from "../src/db/seed";
import { fakeLimiter } from "./d1";
import { createTestContext } from "./helpers";

let ctx: Awaited<ReturnType<typeof createTestContext>>;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.dispose();
});

beforeEach(async () => {
  await seedD1(ctx.d1);
});

const json = async (res: Response) => (await res.json()) as unknown;

async function slotsOf(slug: string, query = "") {
  const res = await ctx.request(`/api/therapists/${slug}/slots${query}`);
  expect(res.status).toBe(200);
  return slotsResponseSchema.parse(await json(res));
}

async function firstSlot(slug: string, modality?: "online" | "presential") {
  const { days } = await slotsOf(slug, modality ? `?modality=${modality}` : "");
  const slot = days.flatMap((d) => d.slots)[0];
  if (!slot) throw new Error(`Sin bloques para ${slug}`);
  return slot;
}

const booking = (overrides: Record<string, unknown> = {}) => ({
  therapistSlug: "daniela-orellana",
  modality: "online",
  patientName: "Paciente de Prueba",
  patientEmail: "Paciente@Ejemplo.demo",
  patientPhone: "+56 9 2222 3333",
  forWhom: "self",
  consent: true,
  ...overrides,
});

describe("POST /api/match", () => {
  it("recomienda primero a quien mejor coincide y explica por qué", async () => {
    const res = await ctx.postJson("/api/match", {
      forWhom: "self",
      ageGroup: "teen",
      topics: ["ansiedad-estres"],
      modality: "online",
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = matchResponseSchema.parse(await json(res));
    expect(body.relaxed).toBe(false);
    expect(body.results[0]?.therapist.slug).toBe("matias-errazuriz");
    expect(body.results[0]?.reasons).toEqual(
      expect.arrayContaining([
        { type: "topic", value: "ansiedad-estres" },
        { type: "ageGroup", value: "teen" },
        { type: "modality", value: "online" },
      ]),
    );
    // Solo terapeutas que atienden adolescentes online
    for (const r of body.results) {
      expect(r.therapist.ageGroups).toContain("teen");
      expect(r.therapist.modalities).toContain("online");
    }
  });

  it("para terapia de pareja recomienda solo a quien la ofrece", async () => {
    const res = await ctx.postJson("/api/match", { forWhom: "couple", ageGroup: "adult" });
    const body = matchResponseSchema.parse(await json(res));
    expect(body.results.map((r) => r.therapist.slug)).toEqual(["ignacio-barrientos"]);
  });

  it("un niño con preferencia online recibe opciones aproximadas", async () => {
    const res = await ctx.postJson("/api/match", {
      forWhom: "child",
      ageGroup: "child",
      modality: "online",
    });
    const body = matchResponseSchema.parse(await json(res));
    expect(body.relaxed).toBe(true);
    expect(body.results[0]?.therapist.slug).toBe("camila-fuentealba");
  });

  it("no guarda nada en la base de datos", async () => {
    const before = await ctx.db.select().from(appointments);
    await ctx.postJson("/api/match", { forWhom: "self", ageGroup: "adult" });
    expect(await ctx.db.select().from(appointments)).toHaveLength(before.length);
  });

  it("valida el cuestionario", async () => {
    const res = await ctx.postJson("/api/match", { forWhom: "self", ageGroup: "bebe" });
    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await json(res)).error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/therapists/:slug/slots", () => {
  it("devuelve 14 días de bloques futuros, en hora de Santiago", async () => {
    const body = await slotsOf("felipe-carrasco");
    expect(body.timezone).toBe("America/Santiago");
    expect(body.days).toHaveLength(14);
    const all = body.days.flatMap((d) => d.slots);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((s) => Date.parse(s.startsAt) > Date.now())).toBe(true);
    // Felipe atiende 08:00–11:00 y 18:00–20:00
    expect(new Set(all.map((s) => s.time))).toEqual(
      new Set(["08:00", "09:00", "10:00", "18:00", "19:00"]),
    );
  });

  it("filtra por modalidad", async () => {
    const body = await slotsOf("matias-errazuriz", "?modality=presential");
    const all = body.days.flatMap((d) => d.slots);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((s) => s.modalities.includes("presential"))).toBe(true);
    // Matías atiende presencial solo martes y jueves
    expect(
      body.days.filter((d) => d.slots.length > 0).every((d) => [2, 4].includes(d.weekday)),
    ).toBe(true);
  });

  it("no ofrece horarios ya tomados por citas existentes", async () => {
    const [demo] = await ctx.db
      .select()
      .from(appointments)
      .innerJoin(therapists, eq(therapists.id, appointments.therapistId))
      .where(and(eq(therapists.slug, "matias-errazuriz"), eq(appointments.status, "pending")));
    expect(demo).toBeDefined();
    const taken = demo!.appointments.startsAt.toISOString();
    const date = toZonedParts(demo!.appointments.startsAt).date;
    const body = await slotsOf("matias-errazuriz", `?from=${date}&days=1`);
    expect(body.days[0]?.slots.length).toBeGreaterThan(0);
    expect(body.days[0]?.slots.map((s) => s.startsAt)).not.toContain(taken);
  });

  it("valida la consulta y el terapeuta", async () => {
    expect((await ctx.request("/api/therapists/no-existe/slots")).status).toBe(404);
    expect((await ctx.request("/api/therapists/felipe-carrasco/slots?days=90")).status).toBe(400);
    expect((await ctx.request("/api/therapists/felipe-carrasco/slots?from=hoy")).status).toBe(400);
  });
});

describe("POST /api/appointments", () => {
  it("crea una solicitud pendiente con datos mínimos y la saca de la agenda", async () => {
    const slot = await firstSlot("daniela-orellana");
    const res = await ctx.postJson(
      "/api/appointments",
      booking({ startsAt: slot.startsAt, reasonTopic: "duelo-perdidas" }),
    );
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = appointmentResponseSchema.parse(await json(res));
    expect(body).toMatchObject({ status: "pending", startsAt: slot.startsAt, modality: "online" });
    expect(body.reference).toMatch(/^[0-9A-F]{8}$/);
    // La respuesta no devuelve datos personales
    expect(JSON.stringify(body)).not.toMatch(/Paciente|@/);

    const [row] = await ctx.db
      .select()
      .from(appointments)
      .where(eq(appointments.startsAt, new Date(slot.startsAt)));
    expect(row).toMatchObject({
      status: "pending",
      patientEmail: "paciente@ejemplo.demo",
      patientPhone: "+56922223333",
      privacyVersion: "2026-12",
    });
    expect(row?.reasonTopicId).toBe("tp-duelo-perdidas");

    const after = await slotsOf("daniela-orellana");
    expect(after.days.flatMap((d) => d.slots).map((s) => s.startsAt)).not.toContain(slot.startsAt);
  });

  it("rechaza reservar dos veces el mismo horario (409)", async () => {
    const slot = await firstSlot("daniela-orellana");
    expect(
      (await ctx.postJson("/api/appointments", booking({ startsAt: slot.startsAt }))).status,
    ).toBe(201);
    const second = await ctx.postJson(
      "/api/appointments",
      booking({ startsAt: slot.startsAt, patientEmail: "otra@ejemplo.demo" }),
    );
    expect(second.status).toBe(409);
    expect(apiErrorSchema.parse(await json(second)).error.code).toBe("SLOT_UNAVAILABLE");
  });

  it("rechaza horarios que no son bloques reales de la agenda", async () => {
    const slot = await firstSlot("daniela-orellana");
    const shifted = new Date(Date.parse(slot.startsAt) + 5 * 60_000).toISOString();
    const res = await ctx.postJson("/api/appointments", booking({ startsAt: shifted }));
    expect(res.status).toBe(409);

    const past = await ctx.postJson(
      "/api/appointments",
      booking({ startsAt: "2020-01-06T12:00:00.000Z" }),
    );
    expect(past.status).toBe(409);
  });

  it("rechaza una modalidad que no se ofrece en ese bloque (422)", async () => {
    const slot = await firstSlot("daniela-orellana");
    const res = await ctx.postJson(
      "/api/appointments",
      booking({ startsAt: slot.startsAt, modality: "presential" }),
    );
    expect(res.status).toBe(422);
    expect(apiErrorSchema.parse(await json(res)).error.code).toBe("MODALITY_UNAVAILABLE");
  });

  it("exige consentimiento y valida los datos", async () => {
    const slot = await firstSlot("daniela-orellana");
    const res = await ctx.postJson(
      "/api/appointments",
      booking({ startsAt: slot.startsAt, consent: false, patientEmail: "x" }),
    );
    expect(res.status).toBe(400);
    const paths = apiErrorSchema.parse(await json(res)).error.details?.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(["consent", "patientEmail"]));
  });

  it("rechaza un motivo desconocido", async () => {
    const slot = await firstSlot("daniela-orellana");
    const res = await ctx.postJson(
      "/api/appointments",
      booking({ startsAt: slot.startsAt, reasonTopic: "no-existe" }),
    );
    expect(res.status).toBe(400);
  });

  it("404 si el terapeuta no existe", async () => {
    const res = await ctx.postJson(
      "/api/appointments",
      booking({ therapistSlug: "no-existe", startsAt: "2027-01-04T12:00:00.000Z" }),
    );
    expect(res.status).toBe(404);
  });

  it("ignora a los bots que rellenan el campo trampa", async () => {
    const slot = await firstSlot("daniela-orellana");
    const before = (await ctx.db.select().from(appointments)).length;
    const res = await ctx.postJson(
      "/api/appointments",
      booking({ startsAt: slot.startsAt, website: "spam" }),
    );
    expect(res.status).toBe(201);
    expect(await ctx.db.select().from(appointments)).toHaveLength(before);
  });

  it("limita las solicitudes por IP (429)", async () => {
    const env = { ...ctx.env, FORM_LIMITER: fakeLimiter(1) };
    const send = (startsAt: string) =>
      ctx.app.request(
        "/api/appointments",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "cf-connecting-ip": "203.0.113.9" },
          body: JSON.stringify(booking({ startsAt })),
        },
        env,
      );
    const { days } = await slotsOf("daniela-orellana");
    const [a, b] = days.flatMap((d) => d.slots);
    expect((await send(a!.startsAt)).status).toBe(201);
    expect((await send(b!.startsAt)).status).toBe(429);
  });
});
