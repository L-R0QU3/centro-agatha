import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

function mockFetch(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }),
  );
}

const healthBody = (db: "up" | "down") => ({
  status: db === "up" ? "ok" : "degraded",
  service: "centro-agatha-api",
  version: "0.1.0",
  db,
  uptimeSeconds: 3,
  timestamp: new Date().toISOString(),
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App (fase 0)", () => {
  it("muestra el nombre del centro y el aviso de portafolio", () => {
    mockFetch(200, healthBody("up"));
    render(<App />);

    expect(screen.getByRole("heading", { name: "Centro Agatha" })).toBeInTheDocument();
    expect(
      screen.getByText("Proyecto de portafolio — no es el sitio oficial del centro"),
    ).toBeInTheDocument();
  });

  it("indica que la API y la BD están conectadas", async () => {
    mockFetch(200, healthBody("up"));
    render(<App />);

    expect(await screen.findByText(/base de datos conectada/)).toBeInTheDocument();
  });

  it("indica cuando la BD no responde", async () => {
    mockFetch(503, healthBody("down"));
    render(<App />);

    expect(await screen.findByText(/base de datos sin conexión/)).toBeInTheDocument();
  });

  it("indica cuando la API no está disponible", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    render(<App />);

    expect(await screen.findByText("API no disponible")).toBeInTheDocument();
  });
});
