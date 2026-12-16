import { MODALITY_LABELS } from "@centro-agatha/shared";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ChevronRight, Plus } from "lucide-react";
import { Link } from "react-router";
import { ButtonLink } from "../../components/ui";
import { ErrorBlock, LoadingBlock } from "../../components/ui/QueryState";
import { adminApi } from "../api";
import { adminKeys } from "../hooks";
import { AdminPage, EmptyState } from "../ui";

export default function TherapistsPage() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: adminKeys.therapists,
    queryFn: ({ signal }) => adminApi.therapists(signal),
  });

  return (
    <AdminPage
      title="Terapeutas"
      description="Perfiles públicos, temas que trabajan y horario de atención."
      actions={
        <ButtonLink to="/admin/terapeutas/nuevo">
          <Plus aria-hidden="true" className="h-4 w-4" />
          Nuevo terapeuta
        </ButtonLink>
      }
    >
      {isPending ? (
        <LoadingBlock className="h-96" />
      ) : isError ? (
        <ErrorBlock onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState>Aún no hay terapeutas.</EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.map((t) => (
            <li key={t.id}>
              <Link
                to={`/admin/terapeutas/${t.id}`}
                className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-soft transition hover:shadow-lift"
              >
                <img
                  src={t.avatarUrl ?? "/avatars/placeholder.svg"}
                  alt=""
                  className={`h-14 w-14 rounded-full bg-blush ${t.isActive ? "" : "opacity-50 grayscale"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{t.fullName}</span>
                    {!t.isActive && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                        Oculto
                      </span>
                    )}
                    {t.isDemo && (
                      <span className="rounded-full bg-lilac-soft px-2 py-0.5 text-xs font-semibold">
                        Demo
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-sm text-plum/70">{t.titleEs}</span>
                  <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-plum/65">
                    <span>{t.modalities.map((m) => MODALITY_LABELS[m].es).join(" · ")}</span>
                    <span>{t.weeklyBlocks} bloques semanales</span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />
                      {t.upcomingAppointments} citas próximas
                    </span>
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-lilac-deep" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
