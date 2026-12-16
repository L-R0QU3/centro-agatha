import {
  type AdminAppointment,
  APPOINTMENT_STATUSES,
  type AppointmentStatus,
  canTransition,
  MODALITY_LABELS,
} from "@centro-agatha/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, Mail, Phone, Search, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useSearchParams } from "react-router";
import { Field, FormAlert, Select, TextArea, TextInput } from "../../components/forms";
import { Button } from "../../components/ui";
import { ErrorBlock, LoadingBlock } from "../../components/ui/QueryState";
import { ApiRequestError } from "../../lib/api";
import { adminApi } from "../api";
import { formatDateTime } from "../format";
import { adminKeys } from "../hooks";
import {
  AdminPage,
  ConfirmDialog,
  EmptyState,
  FOR_WHOM_LABELS,
  STATUS_LABELS,
  StatusBadge,
  SuccessNotice,
} from "../ui";

const WHEN = [
  { value: "upcoming", label: "Próximas" },
  { value: "past", label: "Pasadas" },
  { value: "all", label: "Todas" },
] as const;
type When = (typeof WHEN)[number]["value"];

const isStatus = (v: string | null): v is AppointmentStatus =>
  APPOINTMENT_STATUSES.includes(v as AppointmentStatus);

export default function AppointmentsPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = isStatus(params.get("estado"))
    ? (params.get("estado") as AppointmentStatus)
    : undefined;
  const therapistId = params.get("terapeuta") ?? undefined;
  const when: When = (WHEN.find((w) => w.value === params.get("cuando"))?.value ??
    "upcoming") as When;
  const q = params.get("q") ?? undefined;
  const page = Math.max(1, Number(params.get("pagina")) || 1);

  const [search, setSearch] = useState(q ?? "");
  const [cancelling, setCancelling] = useState<AdminAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [notice, setNotice] = useState<string>();

  const therapists = useQuery({
    queryKey: adminKeys.therapists,
    queryFn: ({ signal }) => adminApi.therapists(signal),
  });
  const list = useQuery({
    queryKey: [...adminKeys.appointments, { status, therapistId, when, q, page }],
    queryFn: ({ signal }) =>
      adminApi.appointments({ status, therapistId, when, q, page, pageSize: 20 }, signal),
    placeholderData: keepPreviousData,
  });

  const update = useMutation({
    mutationFn: ({
      id,
      ...input
    }: {
      id: string;
      status: "confirmed" | "cancelled" | "completed";
      cancelReason?: string;
    }) => adminApi.updateAppointment(id, input),
    onSuccess: (appointment) => {
      setNotice(
        `Cita ${appointment.reference} de ${appointment.patientName}: ${STATUS_LABELS[appointment.status].toLowerCase()}.`,
      );
      setCancelling(null);
      setCancelReason("");
      void queryClient.invalidateQueries({ queryKey: adminKeys.appointments });
      void queryClient.invalidateQueries({ queryKey: adminKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });

  const setFilter = (next: Record<string, string | undefined>) => {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) merged.set(key, value);
      else merged.delete(key);
    }
    merged.delete("pagina");
    setParams(merged, { replace: true });
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setFilter({ q: search.trim() || undefined });
  };

  const updateError =
    update.error instanceof ApiRequestError
      ? (update.error.details[0]?.message ?? update.error.message)
      : update.error
        ? "No se pudo guardar."
        : undefined;
  // Momento en que llegaron los datos: decide si una cita ya comenzó (sin leer el reloj al renderizar)
  const now = list.dataUpdatedAt;

  return (
    <AdminPage
      title="Citas"
      description="Confirma, cancela o marca como realizadas las solicitudes de hora."
    >
      <div className="mb-5 space-y-4 rounded-2xl bg-white p-4 shadow-soft sm:p-5">
        <div role="group" aria-label="Periodo" className="flex flex-wrap gap-2">
          {WHEN.map((w) => (
            <button
              key={w.value}
              type="button"
              aria-pressed={when === w.value}
              onClick={() => setFilter({ cuando: w.value === "upcoming" ? undefined : w.value })}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                when === w.value ? "bg-plum text-white" : "ring-1 ring-lilac/70 hover:ring-plum"
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_1.4fr]">
          <Field label="Estado">
            {(p) => (
              <Select
                {...p}
                value={status ?? ""}
                onChange={(e) => setFilter({ estado: e.target.value || undefined })}
              >
                <option value="">Todos</option>
                {APPOINTMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Terapeuta">
            {(p) => (
              <Select
                {...p}
                value={therapistId ?? ""}
                onChange={(e) => setFilter({ terapeuta: e.target.value || undefined })}
              >
                <option value="">Todos</option>
                {therapists.data?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <form role="search" onSubmit={submitSearch} className="flex items-end gap-2">
            <div className="flex-1">
              <Field label="Buscar paciente o código">
                {(p) => (
                  <TextInput
                    {...p}
                    type="search"
                    placeholder="Nombre, correo o código"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <Button type="submit" variant="secondary" className="px-4">
              <Search aria-hidden="true" className="h-4 w-4" />
              <span className="sr-only">Buscar</span>
            </Button>
          </form>
        </div>
      </div>

      {notice && (
        <div className="mb-4">
          <SuccessNotice onClose={() => setNotice(undefined)}>{notice}</SuccessNotice>
        </div>
      )}
      {updateError && !cancelling && (
        <div className="mb-4">
          <FormAlert>{updateError}</FormAlert>
        </div>
      )}

      {list.isPending ? (
        <LoadingBlock className="h-96" />
      ) : list.isError ? (
        <ErrorBlock onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <EmptyState>No hay citas con estos filtros.</EmptyState>
      ) : (
        <>
          <p className="mb-2 text-sm text-plum/70" aria-live="polite">
            {list.data.total} {list.data.total === 1 ? "cita" : "citas"}
          </p>
          <ul className="space-y-3">
            {list.data.items.map((a) => {
              const started = Date.parse(a.startsAt) <= now;
              return (
                <li key={a.id} className="rounded-2xl bg-white p-4 shadow-soft sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold tabular-nums">
                          {formatDateTime(a.startsAt)}
                        </span>
                        <StatusBadge status={a.status} />
                        {a.isDemo && (
                          <span className="rounded-full bg-lilac-soft px-2 py-0.5 text-xs font-semibold">
                            Demo
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-lg font-semibold">{a.patientName}</p>
                      <p className="text-sm text-plum/75">
                        Con {a.therapist.fullName} · {MODALITY_LABELS[a.modality].es} ·{" "}
                        {FOR_WHOM_LABELS[a.forWhom]}
                        {a.reasonTopic && <> · Motivo: {a.reasonTopic.nameEs}</>}
                      </p>
                      {a.anonymized ? (
                        <p className="mt-1 text-sm text-plum/60">
                          Datos de contacto eliminados (retención).
                        </p>
                      ) : (
                        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                          <a
                            href={`mailto:${a.patientEmail}`}
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            <Mail aria-hidden="true" className="h-4 w-4 text-lilac-deep" />
                            {a.patientEmail}
                          </a>
                          <a
                            href={`tel:${a.patientPhone}`}
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            <Phone aria-hidden="true" className="h-4 w-4 text-lilac-deep" />
                            {a.patientPhone}
                          </a>
                        </p>
                      )}
                      {a.cancelReason && (
                        <p className="mt-1 text-sm text-rose-800">
                          Motivo de cancelación: {a.cancelReason}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className="font-mono text-sm tracking-wider text-plum/70">
                        {a.reference}
                      </span>
                      <div className="flex flex-wrap justify-end gap-2">
                        {canTransition(a.status, "confirmed") && (
                          <Button
                            className="px-3 py-2 text-sm"
                            disabled={update.isPending}
                            onClick={() => update.mutate({ id: a.id, status: "confirmed" })}
                            aria-label={`Confirmar cita de ${a.patientName}`}
                          >
                            <Check aria-hidden="true" className="h-4 w-4" />
                            Confirmar
                          </Button>
                        )}
                        {canTransition(a.status, "completed") && started && (
                          <Button
                            variant="secondary"
                            className="px-3 py-2 text-sm"
                            disabled={update.isPending}
                            onClick={() => update.mutate({ id: a.id, status: "completed" })}
                            aria-label={`Marcar como realizada la cita de ${a.patientName}`}
                          >
                            <CheckCheck aria-hidden="true" className="h-4 w-4" />
                            Realizada
                          </Button>
                        )}
                        {canTransition(a.status, "cancelled") && (
                          <Button
                            variant="secondary"
                            className="px-3 py-2 text-sm text-rose-800"
                            onClick={() => {
                              update.reset();
                              setCancelling(a);
                            }}
                            aria-label={`Cancelar cita de ${a.patientName}`}
                          >
                            <X aria-hidden="true" className="h-4 w-4" />
                            Cancelar
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {list.data.totalPages > 1 && (
            <nav aria-label="Paginación" className="mt-6 flex items-center justify-center gap-3">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setParams((p) => (p.set("pagina", String(page - 1)), p))}
              >
                Anterior
              </Button>
              <span className="text-sm">
                Página {page} de {list.data.totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= list.data.totalPages}
                onClick={() => setParams((p) => (p.set("pagina", String(page + 1)), p))}
              >
                Siguiente
              </Button>
            </nav>
          )}
        </>
      )}

      <ConfirmDialog
        open={cancelling !== null}
        title="Cancelar cita"
        confirmLabel="Cancelar cita"
        danger
        busy={update.isPending}
        onCancel={() => setCancelling(null)}
        onConfirm={() =>
          cancelling &&
          update.mutate({
            id: cancelling.id,
            status: "cancelled",
            cancelReason: cancelReason.trim(),
          })
        }
      >
        {cancelling && (
          <div className="space-y-4">
            <p>
              {cancelling.patientName} · {formatDateTime(cancelling.startsAt)}. El horario quedará
              disponible otra vez en la agenda pública.
            </p>
            <Field label="Motivo (se guarda en la cita)" hint="Sin información clínica.">
              {(p) => (
                <TextArea
                  {...p}
                  maxLength={300}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
              )}
            </Field>
            {updateError && <FormAlert>{updateError}</FormAlert>}
          </div>
        )}
      </ConfirmDialog>
    </AdminPage>
  );
}
