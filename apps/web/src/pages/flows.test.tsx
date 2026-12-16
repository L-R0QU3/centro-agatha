import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import { mockApi, renderRoute } from "../test/render";

afterEach(async () => {
  await i18n.changeLanguage("es");
});

/** Cuerpo JSON enviado en la última llamada a un endpoint. */
function lastBody(fetchMock: ReturnType<typeof mockApi>, path: string): unknown {
  const call = fetchMock.mock.calls.filter(([input]) => String(input).startsWith(path)).at(-1);
  const init = call?.[1] as RequestInit | undefined;
  return init?.body ? JSON.parse(String(init.body)) : undefined;
}

describe("Encuentra TU terapeuta", () => {
  it("guía el cuestionario y muestra resultados con su explicación", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    renderRoute("/encuentra-tu-terapeuta");

    expect(await screen.findByText("Paso 1 de 5")).toBeInTheDocument();
    const next = screen.getByRole("button", { name: /Siguiente/ });
    expect(next).toBeDisabled();

    await user.click(screen.getByRole("radio", { name: "Para mí" }));
    await user.click(next);
    await user.click(await screen.findByRole("radio", { name: /Adolescentes/ }));
    await user.click(screen.getByRole("button", { name: /Siguiente/ }));

    await user.click(await screen.findByRole("checkbox", { name: "Ansiedad y estrés" }));
    await user.click(screen.getByRole("button", { name: /Siguiente/ }));
    await user.click(await screen.findByRole("radio", { name: "Online (videollamada)" }));
    await user.click(screen.getByRole("button", { name: /Siguiente/ }));
    await user.click(screen.getByRole("button", { name: /Ver mis resultados/ }));

    expect(
      await screen.findByRole("heading", { name: "Tus terapeutas sugeridos" }),
    ).toBeInTheDocument();
    expect(lastBody(fetchMock, "/api/match")).toMatchObject({
      forWhom: "self",
      ageGroup: "teen",
      topics: ["ansiedad-estres"],
      modality: "online",
    });

    const results = screen.getAllByRole("listitem").filter((li) => li.closest("ol"));
    const first = results[0]!;
    expect(within(first).getByText("Mejor coincidencia")).toBeInTheDocument();
    expect(within(first).getByText("88% de afinidad")).toBeInTheDocument();
    expect(within(first).getByText("Ansiedad y estrés")).toBeInTheDocument();
    expect(within(first).getByRole("link", { name: /Agendar/ })).toHaveAttribute(
      "href",
      "/agenda?terapeuta=matias-errazuriz&modalidad=online",
    );

    await user.click(screen.getByRole("button", { name: /Volver a empezar/ }));
    expect(screen.getByText("Paso 1 de 5")).toBeInTheDocument();
  });

  it("limita la elección de temas a dos", async () => {
    const user = userEvent.setup();
    mockApi();
    renderRoute("/encuentra-tu-terapeuta");
    await user.click(await screen.findByRole("radio", { name: "Para mí" }));
    await user.click(screen.getByRole("button", { name: /Siguiente/ }));
    await user.click(await screen.findByRole("radio", { name: /Adultos/ }));
    await user.click(screen.getByRole("button", { name: /Siguiente/ }));

    await user.click(await screen.findByRole("checkbox", { name: "Ansiedad y estrés" }));
    await user.click(screen.getByRole("checkbox", { name: "Duelo y pérdidas" }));
    expect(screen.getByRole("checkbox", { name: "Vida escolar y académica" })).toBeDisabled();
  });

  it("para una pareja solo ofrece el grupo de adultos", async () => {
    const user = userEvent.setup();
    mockApi();
    renderRoute("/encuentra-tu-terapeuta");
    await user.click(await screen.findByRole("radio", { name: /pareja/ }));
    await user.click(screen.getByRole("button", { name: /Siguiente/ }));
    expect(await screen.findByRole("radio", { name: /Adultos/ })).toBeChecked();
    expect(screen.getAllByRole("radio")).toHaveLength(1);
  });
});

describe("Agenda", () => {
  async function chooseSlotAndFill(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole("button", { name: "10:00" }));
    await user.type(screen.getByLabelText(/^Nombre/), "Paciente Demo");
    await user.type(screen.getByLabelText(/^Correo/), "demo@example.com");
    await user.type(screen.getByLabelText(/^Teléfono/), "+56 9 1234 5678");
  }

  it("lee terapeuta y modalidad de la URL y solicita una hora pendiente", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    renderRoute("/agenda?terapeuta=matias-errazuriz&modalidad=online");

    expect(await screen.findByRole("radio", { name: /Matías Errázuriz/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Online" })).toHaveAttribute("aria-pressed", "true");
    // El día sin horas disponibles no se ofrece
    expect(await screen.findAllByRole("button", { name: /hora/ })).toHaveLength(2);

    await chooseSlotAndFill(user);
    await user.click(screen.getByRole("button", { name: /Solicitar hora/ }));
    expect(await screen.findByText("Debes aceptar el aviso de privacidad")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/api/appointments"))).toBe(false);

    await user.click(screen.getByRole("checkbox", { name: /Acepto el/ }));
    await user.click(screen.getByRole("button", { name: /Solicitar hora/ }));

    expect(await screen.findByRole("heading", { name: "¡Solicitud enviada!" })).toBeInTheDocument();
    expect(screen.getByText("A1B2C3D4")).toBeInTheDocument();
    expect(lastBody(fetchMock, "/api/appointments")).toMatchObject({
      therapistSlug: "matias-errazuriz",
      modality: "online",
      patientEmail: "demo@example.com",
      consent: true,
    });
  });

  it("avisa si alguien tomó el horario mientras completaba el formulario", async () => {
    const user = userEvent.setup();
    mockApi((url) =>
      url.pathname === "/api/appointments"
        ? { status: 409, body: { error: { code: "SLOT_TAKEN", message: "Horario tomado" } } }
        : undefined,
    );
    renderRoute("/agenda?terapeuta=matias-errazuriz&modalidad=online");
    await chooseSlotAndFill(user);
    await user.click(screen.getByRole("checkbox", { name: /Acepto el/ }));
    await user.click(screen.getByRole("button", { name: /Solicitar hora/ }));
    expect(await screen.findByText(/Alguien acaba de tomar ese horario/)).toBeInTheDocument();
  });

  it("sin terapeuta elegido, los pasos siguientes quedan bloqueados", async () => {
    mockApi();
    renderRoute("/agenda");
    expect(await screen.findByRole("radio", { name: /Matías Errázuriz/ })).not.toBeChecked();
    expect(screen.queryByRole("button", { name: /Solicitar hora/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Haz el test/ })).toHaveAttribute(
      "href",
      "/encuentra-tu-terapeuta",
    );
  });
});

describe("Blog", () => {
  it("lista artículos de demostración y filtra por categoría", async () => {
    const user = userEvent.setup();
    mockApi();
    const { router } = renderRoute("/blog");
    expect(
      await screen.findByText("Cuidar el sueño también es cuidar la mente"),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/demo/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /Crianza/ }));
    await waitFor(() =>
      expect(
        screen.queryByText("Cuidar el sueño también es cuidar la mente"),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Pantallas en casa: acuerdos posibles")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?categoria=crianza");
  });

  it("muestra el artículo en Markdown sin ejecutar HTML incrustado", async () => {
    mockApi();
    const { container } = renderRoute("/blog/cuidar-el-sueno");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Cuidar el sueño/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Una rutina amable" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Horario regular")).toBeInTheDocument();
    expect(container.querySelector(".prose-agatha script")).toBeNull();
    expect(screen.getByRole("link", { name: /Daniela Orellana/ })).toHaveAttribute(
      "href",
      "/terapeutas/daniela-orellana",
    );
  });

  it("indica cuando un artículo no existe", async () => {
    mockApi();
    renderRoute("/blog/no-existe");
    expect(
      await screen.findByRole("heading", { name: "No encontramos este artículo" }),
    ).toBeInTheDocument();
  });
});

describe("Contacto", () => {
  it("valida, exige consentimiento y envía el mensaje", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    renderRoute("/contacto");

    await user.click(await screen.findByRole("button", { name: /Enviar mensaje/ }));
    expect(await screen.findByText(/Ingresa tu nombre/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nombre/)).toHaveAttribute("aria-invalid", "true");

    await user.type(screen.getByLabelText(/^Nombre/), "Persona Demo");
    await user.type(screen.getByLabelText(/^Correo/), "demo@example.com");
    await user.type(screen.getByLabelText(/^Mensaje/), "Quisiera información sobre los talleres.");
    await user.click(screen.getByRole("checkbox", { name: /Acepto el/ }));
    await user.click(screen.getByRole("button", { name: /Enviar mensaje/ }));

    expect(await screen.findByRole("heading", { name: "¡Mensaje enviado!" })).toBeInTheDocument();
    expect(lastBody(fetchMock, "/api/contact")).toMatchObject({
      name: "Persona Demo",
      email: "demo@example.com",
      consent: true,
    });
  });

  it("precarga el mensaje del Enlace Vincular", async () => {
    mockApi();
    renderRoute("/contacto?motivo=enlace-vincular");
    expect(await screen.findByLabelText(/^Mensaje/)).toHaveValue(
      "Hola, me gustaría solicitar la asesoría gratuita del Enlace Vincular para elegir a mi terapeuta.",
    );
  });

  it("explica el límite de envíos cuando la API responde 429", async () => {
    const user = userEvent.setup();
    mockApi((url) =>
      url.pathname === "/api/contact"
        ? { status: 429, body: { error: { code: "RATE_LIMITED", message: "Demasiadas" } } }
        : undefined,
    );
    renderRoute("/contacto?motivo=enlace-vincular");
    await user.type(await screen.findByLabelText(/^Nombre/), "Persona Demo");
    await user.type(screen.getByLabelText(/^Correo/), "demo@example.com");
    await user.click(screen.getByRole("checkbox", { name: /Acepto el/ }));
    await user.click(screen.getByRole("button", { name: /Enviar mensaje/ }));
    expect(await screen.findByText(/Enviaste varias solicitudes seguidas/)).toBeInTheDocument();
  });
});
