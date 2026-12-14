import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { routes } from "../router";
import {
  testimonialsFixture,
  therapistDetailFixture,
  therapistsFixture,
  topicsFixture,
} from "./fixtures";

type Handler = (url: URL) => { status: number; body: unknown } | undefined;

/** Respuestas por defecto de la API simulada (las mismas formas que valida el contrato Zod). */
const defaultHandler: Handler = (url) => {
  const path = url.pathname;
  if (path === "/api/topics") return { status: 200, body: topicsFixture };
  if (path === "/api/testimonials") return { status: 200, body: testimonialsFixture };
  if (path === "/api/therapists") {
    const ageGroup = url.searchParams.get("ageGroup");
    const modality = url.searchParams.get("modality");
    const body = therapistsFixture.filter(
      (t) =>
        (!ageGroup || t.ageGroups.includes(ageGroup as never)) &&
        (!modality || t.modalities.includes(modality as never)),
    );
    return { status: 200, body };
  }
  if (path === `/api/therapists/${therapistDetailFixture.slug}`) {
    return { status: 200, body: therapistDetailFixture };
  }
  if (path.startsWith("/api/therapists/")) {
    return {
      status: 404,
      body: { error: { code: "NOT_FOUND", message: "Terapeuta no encontrado" } },
    };
  }
  return undefined;
};

/** Reemplaza fetch por una API simulada y devuelve el mock para inspeccionar las llamadas. */
export function mockApi(override?: Handler) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), "http://localhost");
    const result = override?.(url) ?? defaultHandler(url);
    if (!result) throw new Error(`Petición no simulada: ${url.pathname}`);
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Renderiza la app completa (layout + rutas reales) en una URL dada. */
export function renderRoute(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...utils, router };
}
