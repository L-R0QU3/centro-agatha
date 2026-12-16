/* eslint-disable react-refresh/only-export-components -- archivo de configuración de rutas, no un componente */
import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router";
import { Layout } from "./components/layout/Layout";
import { Container } from "./components/ui";
import { LoadingBlock } from "./components/ui/QueryState";
import HomePage from "./pages/home/HomePage";
import { NotFoundPage } from "./pages/SimplePages";

// Las páginas secundarias se cargan bajo demanda (code splitting)
const TherapistsPage = lazy(() => import("./pages/TherapistsPage"));
const TherapistProfilePage = lazy(() => import("./pages/TherapistProfilePage"));
const MatchPage = lazy(() => import("./pages/MatchPage"));
const BookingPage = lazy(() => import("./pages/BookingPage"));
const BlogPage = lazy(() => import("./pages/BlogPage"));
const BlogPostPage = lazy(() => import("./pages/BlogPostPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));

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
      { path: "encuentra-tu-terapeuta", element: withSuspense(<MatchPage />) },
      { path: "agenda", element: withSuspense(<BookingPage />) },
      { path: "blog", element: withSuspense(<BlogPage />) },
      { path: "blog/:slug", element: withSuspense(<BlogPostPage />) },
      { path: "contacto", element: withSuspense(<ContactPage />) },
      { path: "privacidad", element: withSuspense(<PrivacyPage />) },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
