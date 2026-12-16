import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import { mockApi, renderRoute } from "../test/render";

afterEach(async () => {
  await i18n.changeLanguage("es");
});

describe("Layout", () => {
  it("muestra la navegación y el aviso de portafolio en el footer", async () => {
    mockApi();
    renderRoute("/");

    const nav = screen.getAllByRole("navigation", { name: "Navegación principal" })[0]!;
    expect(within(nav).getByRole("link", { name: "Terapeutas" })).toHaveAttribute(
      "href",
      "/terapeutas",
    );
    expect(
      screen.getByText("Proyecto de portafolio — no es el sitio oficial del centro"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Innovo Soluciones/)).toBeInTheDocument();
  });

  it("cambia todo el sitio a inglés con el selector de idioma", async () => {
    mockApi();
    const user = userEvent.setup();
    renderRoute("/");

    const [group] = screen.getAllByRole("group", { name: "Cambiar idioma" });
    await user.click(within(group!).getByRole("button", { name: "en" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Welcome to your space" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Portfolio project — not the center's official website"),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });
});

describe("Inicio", () => {
  it("presenta la bienvenida, la frase de Frankl y el horario", async () => {
    mockApi();
    renderRoute("/");

    expect(
      screen.getByRole("heading", { level: 1, name: "Bienvenido a tu espacio" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/La Psicoterapia es una confrontación con uno mismo/),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Lunes a viernes").length).toBeGreaterThan(0);
    expect(screen.getAllByText("08:00–20:00").length).toBeGreaterThan(0);
  });

  it("alterna entre misión y visión", async () => {
    mockApi();
    const user = userEvent.setup();
    renderRoute("/");

    expect(screen.getByRole("tabpanel")).toHaveTextContent(/Acompañar la salud mental/);
    await user.click(screen.getByRole("tab", { name: "Visión" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent(/comunidad terapéutica reconocida/);
  });

  it("carga una vista previa del equipo desde la API, marcada como demo", async () => {
    mockApi();
    renderRoute("/");

    expect(
      await screen.findByRole("heading", { name: "Ps. Camila Fuentealba Rojas" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Demo").length).toBeGreaterThan(0);
  });

  it("muestra un error con opción de reintentar si la API falla", async () => {
    mockApi((url) =>
      url.pathname === "/api/therapists"
        ? { status: 500, body: { error: { code: "INTERNAL", message: "x" } } }
        : undefined,
    );
    renderRoute("/");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No pudimos cargar esta información",
    );
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});

describe("Terapeutas", () => {
  it("lista los terapeutas con el aviso de perfiles ficticios", async () => {
    mockApi();
    renderRoute("/terapeutas");

    expect(await screen.findByText("3 terapeutas")).toBeInTheDocument();
    expect(screen.getByText(/Los perfiles son ficticios/)).toBeInTheDocument();
  });

  it("filtra por grupo etario y guarda el filtro en la URL", async () => {
    const fetchMock = mockApi();
    const user = userEvent.setup();
    const { router } = renderRoute("/terapeutas");
    await screen.findByText("3 terapeutas");

    const ageGroup = screen.getByRole("group", { name: "¿Para quién?" });
    await user.click(within(ageGroup).getByRole("button", { name: "Niños" }));

    expect(await screen.findByText("1 terapeuta")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?edad=child");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/therapists?ageGroup=child"),
      expect.anything(),
    );
    expect(within(ageGroup).getByRole("button", { name: "Niños" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("lee los filtros desde la URL e ignora valores inválidos", async () => {
    mockApi();
    renderRoute("/terapeutas?modalidad=online&edad=bebes");

    // edad=bebes no es válida: se ignora todo el set de filtros para no romper la página
    expect(await screen.findByText("3 terapeutas")).toBeInTheDocument();
  });

  it("muestra un estado vacío con acceso al Enlace Vincular", async () => {
    mockApi((url) => (url.pathname === "/api/therapists" ? { status: 200, body: [] } : undefined));
    renderRoute("/terapeutas?tema=duelo-perdidas");

    expect(
      await screen.findByRole("heading", { name: "No encontramos terapeutas con esos filtros" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Solicitar asesoría gratuita" })).toHaveAttribute(
      "href",
      "/contacto?motivo=enlace-vincular",
    );
  });
});

describe("Perfil de terapeuta", () => {
  it("muestra biografía, temas y horario semanal", async () => {
    mockApi();
    renderRoute("/terapeutas/daniela-orellana");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Ps. Daniela Orellana Paredes" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Acompaña procesos de duelo.")).toBeInTheDocument();
    expect(screen.getByText("Supervisión clínica")).toBeInTheDocument();
    expect(screen.getByText("Lunes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Agendar con Daniela/ })).toHaveAttribute(
      "href",
      "/agenda?terapeuta=daniela-orellana",
    );
  });

  it("muestra la biografía en inglés cuando el sitio está en inglés", async () => {
    mockApi();
    await i18n.changeLanguage("en");
    renderRoute("/terapeutas/daniela-orellana");

    expect(await screen.findByText("She supports grief processes.")).toBeInTheDocument();
    expect(screen.getByText("Monday")).toBeInTheDocument();
  });

  it("muestra un mensaje claro si el perfil no existe", async () => {
    mockApi();
    renderRoute("/terapeutas/no-existe");

    expect(
      await screen.findByRole("heading", { name: "No encontramos este perfil" }),
    ).toBeInTheDocument();
  });
});

describe("Otras rutas", () => {
  it("el footer enlaza al aviso de privacidad", async () => {
    mockApi();
    renderRoute("/privacidad");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Aviso de privacidad" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Aviso de privacidad" })).toHaveAttribute(
      "href",
      "/privacidad",
    );
    expect(screen.getByText(/nunca pedimos diagnósticos/i)).toBeInTheDocument();
  });

  it("una ruta desconocida muestra la página 404", async () => {
    mockApi();
    renderRoute("/no-existe");
    expect(screen.getByRole("heading", { name: "Página no encontrada" })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Volver al inicio" })).toBeInTheDocument(),
    );
  });
});
