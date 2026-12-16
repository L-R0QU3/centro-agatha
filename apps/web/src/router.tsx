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

// Panel de administración: un bloque de código aparte que el público nunca descarga
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const AdminLogin = lazy(() => import("./admin/pages/LoginPage"));
const AdminDashboard = lazy(() => import("./admin/pages/DashboardPage"));
const AdminAppointments = lazy(() => import("./admin/pages/AppointmentsPage"));
const AdminTherapists = lazy(() => import("./admin/pages/TherapistsPage"));
const AdminTherapistEdit = lazy(() => import("./admin/pages/TherapistEditPage"));
const AdminPosts = lazy(() => import("./admin/pages/PostsPage"));
const AdminPostEdit = lazy(() => import("./admin/pages/PostEditPage"));
const AdminMessages = lazy(() => import("./admin/pages/MessagesPage"));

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
  { path: "/admin/login", element: withSuspense(<AdminLogin />) },
  {
    path: "/admin",
    element: withSuspense(<AdminLayout />),
    children: [
      { index: true, element: <AdminDashboard /> },
      { path: "citas", element: <AdminAppointments /> },
      { path: "terapeutas", element: <AdminTherapists /> },
      { path: "terapeutas/nuevo", element: <AdminTherapistEdit /> },
      { path: "terapeutas/:id", element: <AdminTherapistEdit /> },
      { path: "blog", element: <AdminPosts /> },
      { path: "blog/nuevo", element: <AdminPostEdit /> },
      { path: "blog/:id", element: <AdminPostEdit /> },
      { path: "mensajes", element: <AdminMessages /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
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
