import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck2,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Newspaper,
  Users,
  X,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { LoadingBlock } from "../components/ui/QueryState";
import { adminApi } from "./api";
import { isUnauthenticated, useAdminMe, useDashboard } from "./hooks";

const NAV = [
  { to: "/admin", label: "Resumen", icon: LayoutDashboard, end: true },
  { to: "/admin/citas", label: "Citas", icon: CalendarCheck2, badge: "appointments" },
  { to: "/admin/terapeutas", label: "Terapeutas", icon: Users },
  { to: "/admin/blog", label: "Blog", icon: Newspaper },
  { to: "/admin/mensajes", label: "Mensajes", icon: Mail, badge: "messages" },
] as const;

function Badge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="ml-auto rounded-full bg-lilac px-2 py-0.5 text-xs font-bold text-plum-deep">
      {count}
      <span className="sr-only"> pendientes</span>
    </span>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { data: me } = useAdminMe();
  const { data: dashboard } = useDashboard();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: adminApi.logout,
    onSettled: () => {
      queryClient.removeQueries({ queryKey: ["admin"] });
      window.location.assign("/admin/login");
    },
  });
  const counts = {
    appointments: dashboard?.counts.pendingAppointments ?? 0,
    messages: dashboard?.counts.unreadMessages ?? 0,
  };

  return (
    <div className="flex h-full flex-col gap-6 p-5">
      <div className="flex items-center gap-3">
        <img src="/illustrations/logo-mark.webp" alt="" className="h-10 w-10" />
        <div>
          <p className="font-display text-lg leading-tight">Centro Agatha</p>
          <p className="text-xs font-semibold tracking-wide text-lilac-deep uppercase">
            Panel de administración
          </p>
        </div>
      </div>

      <nav aria-label="Panel de administración">
        <ul className="space-y-1">
          {NAV.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={"end" in item}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition ${
                    isActive ? "bg-plum text-white" : "text-plum hover:bg-blush"
                  }`
                }
              >
                <item.icon aria-hidden="true" className="h-5 w-5" />
                {item.label}
                {"badge" in item && <Badge count={counts[item.badge]} />}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-auto space-y-3 border-t border-lilac/40 pt-4 text-sm">
        {me && (
          <p>
            <span className="block font-semibold">{me.name}</span>
            <span className="text-plum/65">{me.email}</span>
          </p>
        )}
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 font-semibold hover:underline"
        >
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
          Ver el sitio
        </a>
        <button
          type="button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="flex items-center gap-2 font-semibold text-rose-800 hover:underline"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

/**
 * Estructura del panel. Si no hay sesión, redirige al login recordando la página pedida.
 * Todo el panel está en español: es una herramienta interna del centro.
 */
export default function AdminLayout() {
  const me = useAdminMe();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  if (me.isPending) {
    return (
      <div className="grid min-h-screen place-items-center bg-blush p-6">
        <LoadingBlock className="h-40 w-full max-w-md" />
      </div>
    );
  }
  if (me.isError) {
    if (isUnauthenticated(me.error)) {
      const next = encodeURIComponent(location.pathname + location.search);
      return <Navigate to={`/admin/login?next=${next}`} replace />;
    }
    return (
      <div className="grid min-h-screen place-items-center bg-blush p-6 text-center">
        <p>No pudimos verificar tu sesión. Revisa tu conexión y recarga la página.</p>
      </div>
    );
  }

  return (
    <div
      lang="es"
      className="min-h-screen bg-blush text-plum lg:grid lg:grid-cols-[260px_minmax(0,1fr)]"
    >
      <meta name="robots" content="noindex, nofollow" />
      <a
        href="#admin-main"
        className="sr-only z-50 rounded-lg bg-plum px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>

      {/* Escritorio */}
      <aside className="sticky top-0 hidden h-screen border-r border-lilac/40 bg-white lg:block">
        <Sidebar />
      </aside>

      {/* Móvil */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-lilac/40 bg-white px-4 py-3 lg:hidden">
        <p className="font-display text-lg">Panel · Centro Agatha</p>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-expanded={menuOpen}
          aria-controls="admin-drawer"
          className="rounded-lg p-2 hover:bg-blush"
        >
          <Menu aria-hidden="true" className="h-6 w-6" />
          <span className="sr-only">Abrir menú</span>
        </button>
      </div>
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-plum-deep/40"
            onClick={() => setMenuOpen(false)}
          />
          <aside id="admin-drawer" className="absolute inset-y-0 left-0 w-72 bg-white shadow-lift">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="absolute top-4 right-4 rounded-lg p-1 hover:bg-blush"
            >
              <X aria-hidden="true" className="h-5 w-5" />
              <span className="sr-only">Cerrar menú</span>
            </button>
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <main id="admin-main" className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
        <Suspense fallback={<LoadingBlock className="h-96" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
