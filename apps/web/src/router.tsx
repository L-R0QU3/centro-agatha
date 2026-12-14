/* eslint-disable react-refresh/only-export-components -- archivo de configuración de rutas, no un componente */
import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router";
import { Layout } from "./components/layout/Layout";
import { Container } from "./components/ui";
import { LoadingBlock } from "./components/ui/QueryState";
import HomePage from "./pages/home/HomePage";
import { ComingSoonPage, NotFoundPage } from "./pages/SimplePages";

// Las páginas secundarias se cargan bajo demanda (code splitting)
const TherapistsPage = lazy(() => import("./pages/TherapistsPage"));
const TherapistProfilePage = lazy(() => import("./pages/TherapistProfilePage"));

const withSuspense = (node: ReactNode) => (
  <Suspense
    fallback={
      <Container className="py-14">
        <LoadingBlock className="h-96" />
      </Container>
    }
  >
    {node}
  </Suspense>
);

/** Rutas del sitio (exportadas para reutilizarlas en los tests con un router en memoria). */
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "terapeutas", element: withSuspense(<TherapistsPage />) },
      { path: "terapeutas/:slug", element: withSuspense(<TherapistProfilePage />) },
      {
        path: "encuentra-tu-terapeuta",
        element: <ComingSoonPage phase="match" titleKey="nav.match" />,
      },
      { path: "agenda", element: <ComingSoonPage phase="agenda" titleKey="nav.book" /> },
      { path: "blog", element: <ComingSoonPage phase="blog" titleKey="nav.blog" /> },
      { path: "contacto", element: <ComingSoonPage phase="contact" titleKey="nav.contact" /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
