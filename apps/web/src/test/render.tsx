import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { routes } from "../router";
import {
  blogCategoriesFixture,
  blogPostFixture,
  blogPostsFixture,
  matchFixture,
  slotsFixture,
  testimonialsFixture,
  therapistDetailFixture,
  therapistsFixture,
  topicsFixture,
} from "./fixtures";

type Handler = (url: URL, init?: RequestInit) => { status: number; body: unknown } | undefined;

/** Respuestas por defecto de la API simulada (las mismas formas que valida el contrato Zod). */
const defaultHandler: Handler = (url) => {
  const path = url.pathname;
  if (path === "/api/match") return { status: 200, body: matchFixture };
  if (/^\/api\/therapists\/[^/]+\/slots$/.test(path)) return { status: 200, body: slotsFixture };
  if (path === "/api/appointments") {
    const slot = slotsFixture.days[0]!.slots[0]!;
    return {
      status: 201,
      body: {
        reference: "A1B2C3D4",
        status: "pending",
        therapist: { slug: "matias-errazuriz", fullName: "Matías Errázuriz Vidal" },
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        modality: "online",
      },
    };
  }
  if (path === "/api/contact") return { status: 201, body: { ok: true } };
  if (path === "/api/blog/categories") return { status: 200, body: blogCategoriesFixture };
  if (path === "/api/blog/posts") {
    const category = url.searchParams.get("category");
    const items = blogPostsFixture.filter((p) => !category || p.category?.slug === category);
    return {
      status: 200,
      body: { items, page: 1, pageSize: 6, total: items.length, totalPages: 1 },
    };
  }
  if (path === `/api/blog/posts/${blogPostFixture.slug}`)
    return { status: 200, body: blogPostFixture };
  if (path.startsWith("/api/blog/posts/")) {
    return {
      status: 404,
      body: { error: { code: "NOT_FOUND", message: "Artículo no encontrado" } },
    };
  }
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
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const result = override?.(url, init) ?? defaultHandler(url, init);
    if (!result) throw new Error(`Petición no simulada: ${url.pathname}`);
    if (result.status === 204) return new Response(null, { status: 204 });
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
