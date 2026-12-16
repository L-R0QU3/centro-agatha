import type { AdminMessage } from "@centro-agatha/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Mail, MailOpen, Phone, Trash2 } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { FormAlert } from "../../components/forms";
import { Button } from "../../components/ui";
import { ErrorBlock, LoadingBlock } from "../../components/ui/QueryState";
import { adminApi } from "../api";
import { describeError } from "../errors";
import { formatDateTime } from "../format";
import { adminKeys } from "../hooks";
import { AdminPage, ConfirmDialog, EmptyState } from "../ui";

export default function MessagesPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const box = params.get("bandeja") === "archivados" ? "archived" : "inbox";
  const page = Math.max(1, Number(params.get("pagina")) || 1);
  const [deleting, setDeleting] = useState<AdminMessage | null>(null);

  const list = useQuery({
    queryKey: [...adminKeys.messages, { box, page }],
    queryFn: ({ signal }) => adminApi.messages({ box, page, pageSize: 20 }, signal),
    placeholderData: keepPreviousData,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.messages });
    void queryClient.invalidateQueries({ queryKey: adminKeys.dashboard });
  };
  const update = useMutation({
    mutationFn: ({ id, ...input }: { id: string; read?: boolean; archived?: boolean }) =>
      adminApi.updateMessage(id, input),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteMessage(id),
    onSuccess: () => {
      setDeleting(null);
      refresh();
    },
  });

  const error = describeError(update.error ?? remove.error).message;

  return (
    <AdminPage title="Mensajes" description="Mensajes del formulario de contacto.">
      <div role="tablist" aria-label="Bandeja" className="mb-5 flex gap-2">
        {(
          [
            ["inbox", "Recibidos"],
            ["archived", "Archivados"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={box === value}
            onClick={() =>
              setParams(value === "archived" ? { bandeja: "archivados" } : {}, { replace: true })
            }
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              box === value ? "bg-plum text-white" : "bg-white ring-1 ring-lilac/70 hover:ring-plum"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4">
          <FormAlert>{error}</FormAlert>
        </div>
      )}

      {list.isPending ? (
        <LoadingBlock className="h-96" />
      ) : list.isError ? (
        <ErrorBlock onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <EmptyState>
          {box === "inbox" ? "No hay mensajes nuevos." : "No hay mensajes archivados."}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {list.data.items.map((m) => (
            <li
              key={m.id}
              className={`rounded-2xl bg-white p-5 shadow-soft ${m.read ? "" : "ring-2 ring-lilac"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    {!m.read && (
                      <span className="rounded-full bg-plum px-2 py-0.5 text-xs font-bold text-white">
                        Nuevo
                      </span>
                    )}
                    <span className="font-semibold">{m.name}</span>
                    <span className="text-sm text-plum/65">{formatDateTime(m.createdAt)}</span>
                  </p>
                  {!m.anonymized && (
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <a
                        href={`mailto:${m.email}`}
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        <Mail aria-hidden="true" className="h-4 w-4 text-lilac-deep" />
                        {m.email}
                      </a>
                      {m.phone && (
                        <a
                          href={`tel:${m.phone}`}
                          className="inline-flex items-center gap-1 hover:underline"
                        >
                          <Phone aria-hidden="true" className="h-4 w-4 text-lilac-deep" />
                          {m.phone}
                        </a>
                      )}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button
                    variant="ghost"
                    className="px-2 py-1.5 text-sm"
                    disabled={update.isPending}
                    onClick={() => update.mutate({ id: m.id, read: !m.read })}
                  >
                    {m.read ? (
                      <Mail aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <MailOpen aria-hidden="true" className="h-4 w-4" />
                    )}
                    {m.read ? "Marcar no leído" : "Marcar leído"}
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2 py-1.5 text-sm"
                    disabled={update.isPending}
                    onClick={() => update.mutate({ id: m.id, archived: !m.archived })}
                  >
                    {m.archived ? (
                      <ArchiveRestore aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <Archive aria-hidden="true" className="h-4 w-4" />
                    )}
                    {m.archived ? "Restaurar" : "Archivar"}
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2 py-1.5 text-sm text-rose-800"
                    onClick={() => setDeleting(m)}
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                    Eliminar
                  </Button>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-plum/90">{m.message}</p>
            </li>
          ))}
        </ul>
      )}

      {list.data && list.data.totalPages > 1 && (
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

      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar mensaje"
        confirmLabel="Eliminar"
        danger
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      >
        {deleting && <p>Se eliminará de forma permanente el mensaje de {deleting.name}.</p>}
      </ConfirmDialog>
    </AdminPage>
  );
}
