import { CalendarClock, CalendarCheck2, Mail, Newspaper, ShieldCheck, Users } from "lucide-react";
import type { ComponentType } from "react";
import { Link } from "react-router";
import { ErrorBlock, LoadingBlock } from "../../components/ui/QueryState";
import { formatDateTime } from "../format";
import { useDashboard } from "../hooks";
import { AdminPage, EmptyState, Panel, StatusBadge } from "../ui";

function Stat({
  label,
  value,
  to,
  icon: Icon,
  highlight,
}: {
  label: string;
  value: number;
  to: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  highlight?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-4 rounded-2xl p-5 shadow-soft transition hover:shadow-lift ${
        highlight ? "bg-plum text-white" : "bg-white"
      }`}
    >
      <Icon aria-hidden className={`h-8 w-8 ${highlight ? "text-lilac" : "text-lilac-deep"}`} />
      <span>
        <span className="block font-display text-3xl leading-none">{value}</span>
        <span className={`text-sm ${highlight ? "text-white/80" : "text-plum/70"}`}>{label}</span>
      </span>
    </Link>
  );
}

export default function DashboardPage() {
  const { data, isPending, isError, refetch } = useDashboard();

  return (
    <AdminPage title="Resumen" description="Lo que requiere atención hoy.">
      {isPending ? (
        <LoadingBlock className="h-64" />
      ) : isError ? (
        <ErrorBlock onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Stat
              label="Citas por confirmar"
              value={data.counts.pendingAppointments}
              to="/admin/citas?estado=pending"
              icon={CalendarClock}
              highlight={data.counts.pendingAppointments > 0}
            />
            <Stat
              label="Citas en los próximos 7 días"
              value={data.counts.upcomingWeek}
              to="/admin/citas"
              icon={CalendarCheck2}
            />
            <Stat
              label="Mensajes sin leer"
              value={data.counts.unreadMessages}
              to="/admin/mensajes"
              icon={Mail}
              highlight={data.counts.unreadMessages > 0}
            />
            <Stat
              label="Terapeutas activos"
              value={data.counts.activeTherapists}
              to="/admin/terapeutas"
              icon={Users}
            />
            <Stat
              label={`Artículos publicados · ${data.counts.draftPosts} en borrador`}
              value={data.counts.publishedPosts}
              to="/admin/blog"
              icon={Newspaper}
            />
          </div>

          <Panel
            title="Próximas citas"
            actions={
              <Link to="/admin/citas" className="text-sm font-semibold underline">
                Ver todas
              </Link>
            }
          >
            {data.upcoming.length === 0 ? (
              <EmptyState>No hay citas próximas.</EmptyState>
            ) : (
              <ul className="divide-y divide-lilac/30">
                {data.upcoming.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                    <span className="w-44 font-semibold tabular-nums">
                      {formatDateTime(a.startsAt)}
                    </span>
                    <span className="min-w-0 flex-1">
                      {a.patientName}
                      <span className="text-plum/65"> · con {a.therapist.fullName}</span>
                    </span>
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <p className="flex items-start gap-2 text-sm text-plum/70">
            <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            Retención de datos: los datos personales de citas y mensajes se anonimizan
            automáticamente {data.retentionDays} días después.
          </p>
        </div>
      )}
    </AdminPage>
  );
}
