import {
  adminAppointmentSchema,
  adminMessageSchema,
  adminPostSchema,
  adminTherapistSchema,
  dashboardSchema,
  paginatedSchema,
  RETENTION_DAYS,
  slotsResponseSchema,
  type TherapistInput,
} from "@centro-agatha/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { admins, adminSessions, appointments, contactMessages } from "../src/db/schema";
import { seedD1 } from "../src/db/seed";
import { hashPassword } from "../src/lib/password";
import { sha256Hex } from "../src/lib/session";
import { runRetention } from "../src/services/retention";
import { fakeLimiter } from "./d1";
import { createTestContext } from "./helpers";

let ctx: Awaited<ReturnType<typeof createTestContext>>;
let passwordHash: string;
const EMAIL = "admin@centroagatha.demo";
const PASSWORD = "una-clave-larga-de-prueba";

beforeAll(async () => {
  ctx = await createTestContext();
  passwordHash = await hashPassword(PASSWORD);
});

afterAll(async () => {
  await ctx.dispose();
});

beforeEach(async () => {
  await ctx.db.delete(adminSessions);
  await ctx.db.delete(admins);
  await ctx.db.delete(contactMessages);
  await seedD1(ctx.d1);
  await ctx.db.insert(admins).values({ email: EMAIL, name: "Admin Demo", passwordHash });
});

const json = async (res: Response) => (await res.json()) as Record<string, unknown>;

async function login(password = PASSWORD) {
  return ctx.postJson("/api/admin/auth/login", { email: EMAIL.toUpperCase(), password });
}

/** Inicia sesión y devuelve un cliente que envía la cookie en cada petición. */
async function adminClient() {
  const res = await login();
  expect(res.status).toBe(200);
  const cookie = res.headers.get("set-cookie")!.split(";")[0]!;
  const send = (
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ) =>
    ctx.request(`/api/admin${path}`, {
      method,
      headers: {
        Cookie: cookie,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  return {
    cookie,
    get: (path: string) => send("GET", path),
    post: (path: string, body: unknown, headers?: Record<string, string>) =>
      send("POST", path, body, headers),
    put: (path: string, body: unknown) => send("PUT", path, body),
    patch: (path: string, body: unknown) => send("PATCH", path, body),
    del: (path: string) => send("DELETE", path),
  };
}

// ---------------------------------------------------------------------------
// Autenticación
// ---------------------------------------------------------------------------

describe("autenticación", () => {
  it("inicia sesión con una cookie segura y no guarda el token en claro", async () => {
    const res = await login();
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ email: EMAIL, name: "Admin Demo" });
    expect(res.headers.get("cache-control")).toBe("no-store");

    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(/^__Host-agatha_admin=[0-9a-f]{64};/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\//);

    const token = cookie.split(";")[0]!.split("=")[1]!;
    const [session] = await ctx.db.select().from(adminSessions);
    expect(session!.tokenHash).toBe(await sha256Hex(token));
    expect(session!.tokenHash).not.toBe(token);
  });

  it("responde igual ante contraseña incorrecta o correo inexistente", async () => {
    const wrong = await login("contraseña-equivocada");
    const unknown = await ctx.postJson("/api/admin/auth/login", {
      email: "nadie@ejemplo.demo",
      password: PASSWORD,
    });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await json(wrong)).toEqual(await json(unknown));
    expect(wrong.headers.get("set-cookie")).toBeNull();
  });

  it("protege todas las rutas y cierra la sesión al salir", async () => {
    expect((await ctx.request("/api/admin/auth/me")).status).toBe(401);
    expect((await ctx.request("/api/admin/dashboard")).status).toBe(401);

    const admin = await adminClient();
    expect((await admin.get("/auth/me")).status).toBe(200);

    const out = await admin.post("/auth/logout", {});
    expect(out.status).toBe(204);
    expect(out.headers.get("set-cookie")).toMatch(/Max-Age=0/);
    expect((await admin.get("/auth/me")).status).toBe(401);
  });

  it("rechaza sesiones vencidas", async () => {
    const admin = await adminClient();
    await ctx.db.update(adminSessions).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await admin.get("/auth/me")).status).toBe(401);
  });

  it("rechaza cambios enviados desde otro origen (CSRF)", async () => {
    const admin = await adminClient();
    const res = await admin.post("/auth/logout", {}, { Origin: "https://sitio-malicioso.example" });
    expect(res.status).toBe(403);
    expect((await json(res)).error).toMatchObject({ code: "FORBIDDEN_ORIGIN" });
  });

  it("limita los intentos de inicio de sesión", async () => {
    const limited = await createTestContext({ FORM_LIMITER: fakeLimiter(2) });
    try {
      const attempt = () =>
        limited.postJson("/api/admin/auth/login", { email: EMAIL, password: "mala-clave" });
      expect((await attempt()).status).toBe(401);
      expect((await attempt()).status).toBe(401);
      expect((await attempt()).status).toBe(429);
    } finally {
      await limited.dispose();
    }
  });
});

// ---------------------------------------------------------------------------
// Resumen y citas
// ---------------------------------------------------------------------------

describe("resumen y citas", () => {
  it("entrega los contadores del resumen", async () => {
    const admin = await adminClient();
    await ctx.postJson("/api/contact", {
      name: "Persona Demo",
      email: "demo@ejemplo.demo",
      message: "Quisiera información sobre talleres.",
      consent: true,
    });
    const data = dashboardSchema.parse(await json(await admin.get("/dashboard")));
    expect(data.counts.activeTherapists).toBe(6);
    expect(data.counts.unreadMessages).toBe(1);
    expect(data.counts.publishedPosts).toBeGreaterThan(0);
    expect(data.retentionDays).toBe(RETENTION_DAYS);
    expect(data.upcoming.length).toBeGreaterThan(0);
  });

  it("lista citas con filtros y búsqueda", async () => {
    const admin = await adminClient();
    const page = paginatedSchema(adminAppointmentSchema).parse(
      await json(await admin.get("/appointments?when=all")),
    );
    expect(page.total).toBe(3);
    const target = page.items[0]!;

    const byRef = paginatedSchema(adminAppointmentSchema).parse(
      await json(await admin.get(`/appointments?when=all&q=${target.reference}`)),
    );
    expect(byRef.items.map((a) => a.id)).toEqual([target.id]);

    const invalid = await admin.get("/appointments?status=perdida");
    expect(invalid.status).toBe(400);
  });

  it("sigue el flujo pendiente → confirmada y exige motivo para cancelar", async () => {
    const admin = await adminClient();
    const [pending] = await ctx.db
      .select()
      .from(appointments)
      .where(eq(appointments.status, "pending"));
    expect(pending).toBeDefined();
    if (pending!.startsAt < new Date()) return; // las citas demo pendientes son futuras

    const confirm = await admin.patch(`/appointments/${pending!.id}`, { status: "confirmed" });
    expect(confirm.status).toBe(200);
    expect(adminAppointmentSchema.parse(await json(confirm)).status).toBe("confirmed");

    const early = await admin.patch(`/appointments/${pending!.id}`, { status: "completed" });
    expect(early.status).toBe(422);

    const noReason = await admin.patch(`/appointments/${pending!.id}`, { status: "cancelled" });
    expect(noReason.status).toBe(400);

    const cancel = await admin.patch(`/appointments/${pending!.id}`, {
      status: "cancelled",
      cancelReason: "El paciente pidió reagendar",
    });
    expect(cancel.status).toBe(200);
    expect(adminAppointmentSchema.parse(await json(cancel)).cancelReason).toBe(
      "El paciente pidió reagendar",
    );

    const back = await admin.patch(`/appointments/${pending!.id}`, { status: "confirmed" });
    expect(back.status).toBe(409);
  });

  it("al cancelar, el horario vuelve a quedar disponible", async () => {
    const admin = await adminClient();
    const slots = slotsResponseSchema.parse(
      await json(await ctx.request("/api/therapists/daniela-orellana/slots?modality=online")),
    );
    const slot = slots.days.flatMap((d) => d.slots)[0]!;
    const booked = await ctx.postJson("/api/appointments", {
      therapistSlug: "daniela-orellana",
      startsAt: slot.startsAt,
      modality: "online",
      patientName: "Paciente Demo",
      patientEmail: "p@ejemplo.demo",
      patientPhone: "+56 9 1111 2222",
      consent: true,
    });
    expect(booked.status).toBe(201);
    const [row] = await ctx.db
      .select()
      .from(appointments)
      .where(eq(appointments.startsAt, new Date(slot.startsAt)));

    await admin.patch(`/appointments/${row!.id}`, { status: "cancelled", cancelReason: "Prueba" });
    const again = slotsResponseSchema.parse(
      await json(await ctx.request("/api/therapists/daniela-orellana/slots?modality=online")),
    );
    expect(again.days.flatMap((d) => d.slots).map((s) => s.startsAt)).toContain(slot.startsAt);
  });
});

// ---------------------------------------------------------------------------
// Terapeutas y disponibilidad
// ---------------------------------------------------------------------------

const newTherapist = (overrides: Partial<TherapistInput> = {}): TherapistInput => ({
  slug: "valentina-soto",
  fullName: "Valentina Soto Rivas",
  title: { es: "Psicóloga clínica", en: "Clinical psychologist" },
  approach: { es: "Terapia integrativa", en: "Integrative therapy" },
  bio: {
    es: "Perfil ficticio creado desde el panel para pruebas.",
    en: "Fictional profile created from the admin panel for tests.",
  },
  gender: "female",
  yearsExperience: 4,
  languages: ["es"],
  ageGroups: ["adult"],
  modalities: ["online"],
  offersCouples: false,
  isSupervisor: false,
  avatarUrl: "/avatars/placeholder.svg",
  isActive: true,
  sortOrder: 10,
  topics: [{ slug: "ansiedad-estres", weight: 3 }],
  ...overrides,
});

describe("terapeutas", () => {
  it("crea un terapeuta, valida slug, avatar y temas", async () => {
    const admin = await adminClient();
    const photo = await admin.post(
      "/therapists",
      newTherapist({ avatarUrl: "https://ejemplo.demo/foto.jpg" as never }),
    );
    expect(photo.status).toBe(400);

    const badTopic = await admin.post(
      "/therapists",
      newTherapist({ topics: [{ slug: "no-existe", weight: 2 }] }),
    );
    expect(badTopic.status).toBe(400);

    const created = await admin.post("/therapists", newTherapist());
    expect(created.status).toBe(201);
    const therapist = adminTherapistSchema.parse(await json(created));
    expect(therapist.isDemo).toBe(false);
    expect(therapist.data.topics).toEqual([{ slug: "ansiedad-estres", weight: 3 }]);

    const clash = await admin.post("/therapists", newTherapist());
    expect(clash.status).toBe(409);

    // Aparece en el sitio público
    const pub = await ctx.request("/api/therapists/valentina-soto");
    expect(pub.status).toBe(200);
  });

  it("edita el perfil y lo oculta del sitio al desactivarlo", async () => {
    const admin = await adminClient();
    const current = adminTherapistSchema.parse(
      await json(await admin.get("/therapists/th-felipe-carrasco")),
    );
    const res = await admin.put("/therapists/th-felipe-carrasco", {
      ...current.data,
      yearsExperience: 12,
      isActive: false,
    });
    expect(res.status).toBe(200);
    expect(adminTherapistSchema.parse(await json(res)).data.yearsExperience).toBe(12);
    expect((await ctx.request("/api/therapists/felipe-carrasco")).status).toBe(404);

    const list = (await json(await admin.get("/therapists"))) as unknown as {
      slug: string;
      isActive: boolean;
    }[];
    expect(list.find((t) => t.slug === "felipe-carrasco")?.isActive).toBe(false);
  });

  it("reemplaza el horario semanal y valida solapes y modalidades", async () => {
    const admin = await adminClient();
    const id = "th-daniela-orellana"; // solo atiende online
    const overlap = await admin.put(`/therapists/${id}/availability`, {
      rules: [
        { weekday: 1, startTime: "09:00", endTime: "12:00", modality: null },
        { weekday: 1, startTime: "11:00", endTime: "13:00", modality: null },
      ],
    });
    expect(overlap.status).toBe(400);

    const wrongModality = await admin.put(`/therapists/${id}/availability`, {
      rules: [{ weekday: 1, startTime: "09:00", endTime: "12:00", modality: "presential" }],
    });
    expect(wrongModality.status).toBe(400);

    const ok = await admin.put(`/therapists/${id}/availability`, {
      rules: [{ weekday: 6, startTime: "11:00", endTime: "13:00", modality: "online" }],
    });
    expect(ok.status).toBe(200);
    const saved = adminTherapistSchema.parse(await json(ok));
    expect(saved.rules).toHaveLength(1);

    // El sitio público ahora solo ofrece sábados
    const slots = slotsResponseSchema.parse(
      await json(await ctx.request("/api/therapists/daniela-orellana/slots?days=14")),
    );
    const offered = slots.days.filter((d) => d.slots.length > 0);
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.every((d) => d.weekday === 6)).toBe(true);
  });

  it("marca un día sin atención, avisa conflictos y lo quita del calendario", async () => {
    const admin = await adminClient();
    const before = slotsResponseSchema.parse(
      await json(await ctx.request("/api/therapists/matias-errazuriz/slots?days=14")),
    );
    const day = before.days.find((d) => d.slots.length > 0)!;

    const res = await admin.post("/therapists/th-matias-errazuriz/exceptions", {
      date: day.date,
      reason: "Capacitación",
    });
    expect(res.status).toBe(201);
    const { exception, conflicts } = (await json(res)) as {
      exception: { id: string };
      conflicts: number;
    };
    expect(conflicts).toBeGreaterThanOrEqual(0);

    const dup = await admin.post("/therapists/th-matias-errazuriz/exceptions", { date: day.date });
    expect(dup.status).toBe(409);

    const after = slotsResponseSchema.parse(
      await json(await ctx.request("/api/therapists/matias-errazuriz/slots?days=14")),
    );
    expect(after.days.find((d) => d.date === day.date)?.slots ?? []).toHaveLength(0);

    const removed = await admin.del(`/therapists/th-matias-errazuriz/exceptions/${exception.id}`);
    expect(removed.status).toBe(204);

    const past = await admin.post("/therapists/th-matias-errazuriz/exceptions", {
      date: "2020-01-01",
    });
    expect(past.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// Blog
// ---------------------------------------------------------------------------

describe("blog", () => {
  const post = {
    slug: "articulo-desde-el-panel",
    title: "Un artículo escrito desde el panel",
    excerpt: "Resumen de prueba con el largo mínimo requerido.",
    contentMd: `## Título\n\n${"Contenido de demostración. ".repeat(60)}`,
    categorySlug: "bienestar-emocional",
    authorTherapistId: "th-daniela-orellana",
    status: "draft",
  } as const;

  it("un borrador no se publica hasta cambiar su estado", async () => {
    const admin = await adminClient();
    const categories = (await json(await admin.get("/blog/categories"))) as unknown as {
      slug: string;
    }[];
    const categorySlug = categories[0]!.slug;

    const created = await admin.post("/blog/posts", { ...post, categorySlug });
    expect(created.status).toBe(201);
    const draft = adminPostSchema.parse(await json(created));
    expect(draft.publishedAt).toBeNull();
    expect(draft.readingMinutes).toBeGreaterThanOrEqual(1);
    expect((await ctx.request(`/api/blog/posts/${post.slug}`)).status).toBe(404);

    const published = await admin.put(`/blog/posts/${draft.id}`, {
      ...draft.data,
      status: "published",
    });
    expect(adminPostSchema.parse(await json(published)).publishedAt).not.toBeNull();
    expect((await ctx.request(`/api/blog/posts/${post.slug}`)).status).toBe(200);

    expect((await admin.del(`/blog/posts/${draft.id}`)).status).toBe(204);
    expect((await ctx.request(`/api/blog/posts/${post.slug}`)).status).toBe(404);
  });

  it("valida categoría y slug únicos", async () => {
    const admin = await adminClient();
    const badCategory = await admin.post("/blog/posts", { ...post, categorySlug: "no-existe" });
    expect(badCategory.status).toBe(400);

    const list = (await json(await admin.get("/blog/posts"))) as unknown as { slug: string }[];
    const clash = await admin.post("/blog/posts", {
      ...post,
      categorySlug: null,
      slug: list[0]!.slug,
    });
    expect(clash.status).toBe(409);
  });

  it("gestiona categorías; al borrar una, sus artículos quedan sin categoría", async () => {
    const admin = await adminClient();
    const created = await admin.post("/blog/categories", {
      slug: "nueva-categoria",
      nameEs: "Nueva categoría",
      nameEn: "New category",
    });
    expect(created.status).toBe(201);
    const category = (await json(created)) as { id: string; postCount: number };
    expect(category.postCount).toBe(0);

    const p = adminPostSchema.parse(
      await json(await admin.post("/blog/posts", { ...post, categorySlug: "nueva-categoria" })),
    );
    expect((await admin.del(`/blog/categories/${category.id}`)).status).toBe(204);
    const after = adminPostSchema.parse(await json(await admin.get(`/blog/posts/${p.id}`)));
    expect(after.data.categorySlug).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Mensajes
// ---------------------------------------------------------------------------

describe("mensajes de contacto", () => {
  it("marca como leído, archiva y elimina", async () => {
    const admin = await adminClient();
    await ctx.postJson("/api/contact", {
      name: "Persona Demo",
      email: "demo@ejemplo.demo",
      message: "Quisiera información sobre talleres.",
      consent: true,
    });
    const inbox = paginatedSchema(adminMessageSchema).parse(
      await json(await admin.get("/messages")),
    );
    expect(inbox.total).toBe(1);
    const message = inbox.items[0]!;
    expect(message.read).toBe(false);

    const archived = adminMessageSchema.parse(
      await json(await admin.patch(`/messages/${message.id}`, { archived: true })),
    );
    expect(archived).toMatchObject({ archived: true, read: true });
    expect(
      paginatedSchema(adminMessageSchema).parse(await json(await admin.get("/messages"))).total,
    ).toBe(0);
    expect(
      paginatedSchema(adminMessageSchema).parse(
        await json(await admin.get("/messages?box=archived")),
      ).total,
    ).toBe(1);

    expect((await admin.patch(`/messages/${message.id}`, {})).status).toBe(400);
    expect((await admin.del(`/messages/${message.id}`)).status).toBe(204);
    expect((await admin.del(`/messages/${message.id}`)).status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// Retención de datos
// ---------------------------------------------------------------------------

describe("retención de datos", () => {
  it("anonimiza citas y mensajes antiguos y borra sesiones vencidas", async () => {
    await adminClient();
    const old = new Date(Date.now() - (RETENTION_DAYS + 5) * 86_400_000);
    const [oldAppointment] = await ctx.db
      .insert(appointments)
      .values({
        therapistId: "th-daniela-orellana",
        startsAt: old,
        endsAt: new Date(old.getTime() + 50 * 60_000),
        modality: "online",
        status: "completed",
        patientName: "Paciente Antiguo",
        patientEmail: "antiguo@ejemplo.demo",
        patientPhone: "+56911112222",
        consentAt: old,
        privacyVersion: "2026-12",
      })
      .returning();
    await ctx.db.insert(contactMessages).values([
      {
        name: "Antiguo",
        email: "a@ejemplo.demo",
        message: "Mensaje antiguo de prueba",
        consentAt: old,
        privacyVersion: "2026-12",
        createdAt: old,
      },
      {
        name: "Reciente",
        email: "r@ejemplo.demo",
        message: "Mensaje reciente de prueba",
        consentAt: new Date(),
        privacyVersion: "2026-12",
      },
    ]);
    await ctx.db.update(adminSessions).set({ expiresAt: new Date(Date.now() - 1000) });

    const result = await runRetention(ctx.db);
    expect(result).toEqual({ appointments: 1, messages: 1, sessions: 1 });

    const [appt] = await ctx.db
      .select()
      .from(appointments)
      .where(eq(appointments.id, oldAppointment!.id));
    expect(appt).toMatchObject({
      patientName: "Paciente anonimizado",
      patientEmail: "",
      patientPhone: "",
    });
    expect(appt!.anonymizedAt).not.toBeNull();

    const messages = await ctx.db.select().from(contactMessages);
    expect(messages.find((m) => m.name === "Reciente")?.anonymizedAt).toBeNull();
    expect(messages.some((m) => m.email === "a@ejemplo.demo")).toBe(false);

    // Idempotente: una segunda pasada no vuelve a tocar nada
    expect(await runRetention(ctx.db)).toEqual({ appointments: 0, messages: 0, sessions: 0 });
  });
});
