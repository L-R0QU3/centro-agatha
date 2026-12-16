import {
  type AdminAppointment,
  type AdminMessage,
  type AdminTherapist,
  appointmentUpdateSchema,
  type Dashboard,
} from "@centro-agatha/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { topicsFixture } from "../test/fixtures";
import { mockApi, renderRoute } from "../test/render";

// ---------------------------------------------------------------------------
// API simulada del panel, con estado (sesión, citas, mensajes)
// ---------------------------------------------------------------------------

const admin = { id: "ad-1", email: "admin@centroagatha.demo", name: "Admin Demo" };

const appointment = (overrides: Partial<AdminAppointment> = {}): AdminAppointment => ({
  id: "ap-1",
  reference: "AP000001",
  status: "pending",
  startsAt: "2030-01-14T13:00:00.000Z",
  endsAt: "2030-01-14T13:50:00.000Z",
  modality: "online",
  therapist: { id: "th-1", slug: "matias-errazuriz", fullName: "Matías Errázuriz Vidal" },
  patientName: "Paciente Demo",
  patientEmail: "paciente@ejemplo.demo",
  patientPhone: "+56911112222",
  forWhom: "self",
  reasonTopic: { slug: "ansiedad-estres", nameEs: "Ansiedad y estrés" },
  cancelReason: null,
  isDemo: true,
  anonymized: false,
  createdAt: "2029-12-30T12:00:00.000Z",
  ...overrides,
});

const therapistDetail: AdminTherapist = {
  id: "th-1",
  isDemo: true,
  data: {
    slug: "matias-errazuriz",
    fullName: "Matías Errázuriz Vidal",
    title: { es: "Psicólogo clínico", en: "Clinical psychologist" },
    approach: { es: "Cognitivo-conductual", en: "Cognitive behavioural" },
    bio: { es: "Biografía ficticia de demostración.", en: "Fictional demo biography text." },
    gender: "male",
    yearsExperience: 6,
    languages: ["es", "en"],
    ageGroups: ["teen", "adult"],
    modalities: ["online", "presential"],
    offersCouples: false,
    isSupervisor: false,
    avatarUrl: "/avatars/matias-errazuriz.svg",
    isActive: true,
    sortOrder: 1,
    topics: [{ slug: "ansiedad-estres", weight: 3 }],
  },
  rules: [
    {
      id: "r1",
      weekday: 1,
      startTime: "09:00",
      endTime: "13:00",
      modality: null,
      slotMinutes: 50,
      bufferMinutes: 10,
    },
  ],
  exceptions: [],
};

let state: {
  loggedIn: boolean;
  appointments: AdminAppointment[];
  messages: AdminMessage[];
  calls: { method: string; path: string; body: unknown }[];
};

beforeEach(() => {
  state = {
    loggedIn: true,
    appointments: [
      appointment(),
      appointment({
        id: "ap-2",
        reference: "AP000002",
        status: "confirmed",
        patientName: "Otra Paciente",
      }),
    ],
    messages: [
      {
        id: "m-1",
        name: "Persona Demo",
        email: "persona@ejemplo.demo",
        phone: null,
        message: "Quisiera información sobre los talleres.",
        createdAt: "2029-12-30T12:00:00.000Z",
        read: false,
        archived: false,
        anonymized: false,
      },
    ],
    calls: [],
  };
});

const unauthorized = {
  status: 401,
  body: { error: { code: "UNAUTHENTICATED", message: "Inicia sesión" } },
};
const page = <T,>(items: T[]) => ({
  items,
  page: 1,
  pageSize: 20,
  total: items.length,
  totalPages: 1,
});

function adminHandler(url: URL, init?: RequestInit) {
  const path = url.pathname;
  if (!path.startsWith("/api/admin")) return undefined;
  const method = init?.method ?? "GET";
  const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined;
  const route = path.replace("/api/admin", "");
  state.calls.push({ method, path: route, body });

  if (route === "/auth/login") {
    const { password } = body as { password: string };
    if (password !== "clave-correcta-123") {
      return {
        status: 401,
        body: {
          error: { code: "INVALID_CREDENTIALS", message: "Correo o contraseña incorrectos" },
        },
      };
    }
    state.loggedIn = true;
    return { status: 200, body: admin };
  }
  if (!state.loggedIn) return unauthorized;

  if (route === "/auth/me") return { status: 200, body: admin };
  if (route === "/dashboard") {
    const dashboard: Dashboard = {
      counts: {
        pendingAppointments: 1,
        upcomingWeek: 2,
        unreadMessages: 1,
        activeTherapists: 6,
        publishedPosts: 6,
        draftPosts: 1,
      },
      upcoming: state.appointments,
      retentionDays: 180,
    };
    return { status: 200, body: dashboard };
  }
  if (route === "/appointments") return { status: 200, body: page(state.appointments) };
  const appt = /^\/appointments\/(.+)$/.exec(route);
  if (appt && method === "PATCH") {
    const parsed = appointmentUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return {
        status: 400,
        body: {
          error: {
            code: "VALIDATION_ERROR",
            message: "Datos inválidos",
            details: parsed.error.issues.map((i) => ({
              path: i.path.join("."),
              message: i.message,
            })),
          },
        },
      };
    }
    state.appointments = state.appointments.map((a) =>
      a.id === appt[1]
        ? { ...a, status: parsed.data.status, cancelReason: parsed.data.cancelReason ?? null }
        : a,
    );
    return { status: 200, body: state.appointments.find((a) => a.id === appt[1]) };
  }
  if (route === "/therapists" && method === "GET") {
    return {
      status: 200,
      body: [
        {
          id: "th-1",
          slug: "matias-errazuriz",
          fullName: "Matías Errázuriz Vidal",
          titleEs: "Psicólogo clínico",
          avatarUrl: null,
          isActive: true,
          isDemo: true,
          modalities: ["online"],
          weeklyBlocks: 1,
          upcomingAppointments: 2,
        },
      ],
    };
  }
  if (route === "/therapists" && method === "POST") {
    return { status: 201, body: { ...therapistDetail, id: "th-new", isDemo: false, data: body } };
  }
  if (route.startsWith("/therapists/th-")) return { status: 200, body: therapistDetail };
  if (route === "/blog/categories") {
    return {
      status: 200,
      body: [
        { id: "bc-1", slug: "bienestar", nameEs: "Bienestar", nameEn: "Wellbeing", postCount: 2 },
      ],
    };
  }
  if (route === "/blog/posts" && method === "POST") {
    return {
      status: 201,
      body: { id: "bp-new", isDemo: false, publishedAt: null, readingMinutes: 1, data: body },
    };
  }
  if (route === "/messages")
    return { status: 200, body: page(state.messages.filter((m) => !m.archived)) };
  const msg = /^\/messages\/(.+)$/.exec(route);
  if (msg && method === "PATCH") {
    const patch = body as { archived?: boolean; read?: boolean };
    state.messages = state.messages.map((m) =>
      m.id === msg[1]
        ? { ...m, ...patch, read: patch.archived ? true : (patch.read ?? m.read) }
        : m,
    );
    return { status: 200, body: state.messages.find((m) => m.id === msg[1]) };
  }
  return { status: 404, body: { error: { code: "NOT_FOUND", message: "No encontrado" } } };
}

const setup = () =>
  mockApi((url, init) =>
    url.pathname === "/api/topics" ? { status: 200, body: topicsFixture } : adminHandler(url, init),
  );
const lastCall = (method: string, path: string) =>
  state.calls.filter((c) => c.method === method && c.path === path).at(-1);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Panel: acceso", () => {
  it("sin sesión redirige al login y vuelve a la página pedida tras ingresar", async () => {
    state.loggedIn = false;
    const user = userEvent.setup();
    setup();
    const { router } = renderRoute("/admin/citas");

    expect(
      await screen.findByRole("heading", { name: "Panel de administración" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/login");

    await user.type(screen.getByLabelText("Correo"), "admin@centroagatha.demo");
    await user.type(screen.getByLabelText("Contraseña"), "equivocada");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByText("Correo o contraseña incorrectos")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Contraseña"));
    await user.type(screen.getByLabelText("Contraseña"), "clave-correcta-123");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Citas" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/citas");
  });

  it("ignora destinos externos en ?next", async () => {
    state.loggedIn = false;
    const user = userEvent.setup();
    setup();
    const { router } = renderRoute("/admin/login?next=//sitio-malicioso.example");
    await user.type(await screen.findByLabelText("Correo"), "admin@centroagatha.demo");
    await user.type(screen.getByLabelText("Contraseña"), "clave-correcta-123");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Resumen" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin");
  });

  it("el resumen muestra contadores y avisos en el menú", async () => {
    setup();
    renderRoute("/admin");
    expect(await screen.findByText("Citas por confirmar")).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Panel de administración" });
    await waitFor(() => {
      const links = within(nav)
        .getAllByRole("link")
        .map((l) => l.textContent);
      expect(links).toContain("Citas1 pendientes");
      expect(links).toContain("Mensajes1 pendientes");
    });
    expect(screen.getByText(/se anonimizan automáticamente 180 días después/)).toBeInTheDocument();
  });
});

describe("Panel: citas", () => {
  it("confirma una cita pendiente", async () => {
    const user = userEvent.setup();
    setup();
    renderRoute("/admin/citas");
    await user.click(
      await screen.findByRole("button", { name: "Confirmar cita de Paciente Demo" }),
    );
    expect(await screen.findByText(/AP000001 de Paciente Demo: confirmada/)).toBeInTheDocument();
    expect(lastCall("PATCH", "/appointments/ap-1")?.body).toEqual({ status: "confirmed" });
  });

  it("pide el motivo al cancelar y lo envía", async () => {
    const user = userEvent.setup();
    setup();
    renderRoute("/admin/citas");
    await user.click(await screen.findByRole("button", { name: "Cancelar cita de Otra Paciente" }));

    const dialog = screen.getByRole("dialog", { name: "Cancelar cita" });
    await user.click(within(dialog).getByRole("button", { name: "Cancelar cita" }));
    expect(
      await within(dialog).findByText("Indica brevemente el motivo de la cancelación"),
    ).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/Motivo/), "La paciente pidió reagendar");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar cita" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(lastCall("PATCH", "/appointments/ap-2")?.body).toEqual({
      status: "cancelled",
      cancelReason: "La paciente pidió reagendar",
    });
  });
});

describe("Panel: terapeutas", () => {
  it("valida el formulario y crea un terapeuta con slug automático", async () => {
    const user = userEvent.setup();
    setup();
    const { router } = renderRoute("/admin/terapeutas/nuevo");

    await user.click(await screen.findByRole("button", { name: "Crear terapeuta" }));
    expect(await screen.findByText("Revisa los campos marcados.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre completo")).toHaveAttribute("aria-invalid", "true");

    await user.type(screen.getByLabelText("Nombre completo"), "Valentina Soto Ríos");
    expect(screen.getByLabelText(/^Slug/)).toHaveValue("valentina-soto-rios");
    await user.type(screen.getByLabelText("Título (ES)"), "Psicóloga clínica");
    await user.type(screen.getByLabelText("Title (EN)"), "Clinical psychologist");
    await user.type(screen.getByLabelText("Enfoque (ES)"), "Integrativo");
    await user.type(screen.getByLabelText("Approach (EN)"), "Integrative");
    await user.type(screen.getByLabelText("Biografía (ES)"), "Biografía ficticia de demostración.");
    await user.type(screen.getByLabelText("Biography (EN)"), "Fictional demo biography text.");
    await user.selectOptions(screen.getByLabelText("Ansiedad y estrés"), "3");
    await user.click(screen.getByRole("button", { name: "Crear terapeuta" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/terapeutas/th-new"));
    expect(router.state.location.search).toBe("?tab=horario");
    expect(lastCall("POST", "/therapists")?.body).toMatchObject({
      slug: "valentina-soto-rios",
      avatarUrl: "/avatars/placeholder.svg",
      topics: [{ slug: "ansiedad-estres", weight: 3 }],
    });
  });

  it("no deja guardar bloques de horario solapados", async () => {
    const user = userEvent.setup();
    setup();
    renderRoute("/admin/terapeutas/th-1?tab=horario");
    await user.click(await screen.findByRole("button", { name: /Agregar bloque/ }));
    await user.click(screen.getByRole("button", { name: "Guardar horario" }));
    expect(await screen.findByText("Se solapa con otro bloque del mismo día")).toBeInTheDocument();
    expect(lastCall("PUT", "/therapists/th-1/availability")).toBeUndefined();
  });
});

describe("Panel: blog y mensajes", () => {
  it("muestra la vista previa del Markdown y crea un borrador", async () => {
    const user = userEvent.setup();
    setup();
    renderRoute("/admin/blog/nuevo");
    await user.type(
      await screen.findByLabelText("Título"),
      "Cómo prepararse para la primera sesión",
    );
    await user.type(
      screen.getByLabelText(/^Resumen/),
      "Ideas simples para llegar con más calma a la primera consulta.",
    );
    await user.type(
      screen.getByLabelText("Texto en Markdown"),
      "## Antes de llegar\n\nAnota lo que quieras conversar. **No hace falta** tenerlo todo claro.",
    );
    await user.click(screen.getByRole("tab", { name: /Vista previa/ }));
    expect(screen.getByRole("heading", { level: 2, name: "Antes de llegar" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(lastCall("POST", "/blog/posts")).toBeDefined());
    expect(lastCall("POST", "/blog/posts")?.body).toMatchObject({
      slug: "como-prepararse-para-la-primera-sesion",
      status: "draft",
    });
  });

  it("archiva un mensaje y lo saca de la bandeja", async () => {
    const user = userEvent.setup();
    setup();
    renderRoute("/admin/mensajes");
    expect(await screen.findByText("Quisiera información sobre los talleres.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Archivar/ }));
    expect(await screen.findByText("No hay mensajes nuevos.")).toBeInTheDocument();
    expect(lastCall("PATCH", "/messages/m-1")?.body).toEqual({ archived: true });
  });
});
