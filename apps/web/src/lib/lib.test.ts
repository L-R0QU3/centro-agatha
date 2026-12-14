import { CENTER_HOURS, therapistSummarySchema } from "@centro-agatha/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { therapistsFixture } from "../test/fixtures";
import { api, ApiRequestError } from "./api";
import { formatOpeningHours, mapsLink, weekdayName, whatsappLink } from "./format";

describe("formato", () => {
  it("agrupa los días con el mismo horario", () => {
    expect(formatOpeningHours(CENTER_HOURS, "es")).toEqual([
      { label: "Lunes a viernes", range: "08:00–20:00" },
      { label: "Sábado", range: "11:00–15:00" },
    ]);
    expect(formatOpeningHours(CENTER_HOURS, "en")).toEqual([
      { label: "Monday to Friday", range: "08:00–20:00" },
      { label: "Saturday", range: "11:00–15:00" },
    ]);
  });

  it("nombra los días de la semana en ambos idiomas", () => {
    expect(weekdayName(0, "es")).toBe("Domingo");
    expect(weekdayName(3, "en")).toBe("Wednesday");
  });

  it("arma enlaces de WhatsApp y Google Maps", () => {
    expect(whatsappLink("+56 9 0000 0000")).toBe("https://wa.me/56900000000");
    expect(mapsLink("San Pío X 2390")).toContain("query=San%20P%C3%ADo%20X%202390");
  });
});

describe("cliente de la API", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("los fixtures cumplen el contrato de la API", () => {
    for (const t of therapistsFixture) expect(() => therapistSummarySchema.parse(t)).not.toThrow();
  });

  it("envía los filtros como query string", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await api.therapists({ ageGroup: "teen", modality: "online" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/therapists?ageGroup=teen&modality=online",
      expect.anything(),
    );
  });

  it("convierte una respuesta de error en ApiRequestError con su código", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "No existe" } }), {
            status: 404,
          }),
      ),
    );
    await expect(api.therapist("x")).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
      message: "No existe",
    });
    await expect(api.therapist("x")).rejects.toBeInstanceOf(ApiRequestError);
  });

  it("rechaza respuestas que no cumplen el contrato", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify([{ slug: 1 }]), { status: 200 })),
    );
    await expect(api.therapists()).rejects.toThrow();
  });
});
