/* eslint-disable react-refresh/only-export-components -- componentes y etiquetas del panel */
import type { AppointmentStatus } from "@centro-agatha/shared";
import { CheckCircle2, Inbox, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "../components/ui";

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  completed: "Realizada",
};

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  pending: "bg-amber-100 text-amber-900 ring-amber-300",
  confirmed: "bg-emerald-100 text-emerald-900 ring-emerald-300",
  cancelled: "bg-rose-100 text-rose-900 ring-rose-300",
  completed: "bg-slate-100 text-slate-800 ring-slate-300",
};

export const FOR_WHOM_LABELS = {
  self: "Para sí",
  child: "Hija/o",
  couple: "Pareja",
  other: "Otra persona",
} as const;

export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

/** Encabezado de cada página del panel. */
export function AdminPage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <title>{`${title} · Panel Centro Agatha`}</title>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">{title}</h1>
          {description && <p className="mt-1 text-plum/75">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export function Panel({
  title,
  children,
  className = "",
  actions,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}) {
  return (
    <section className={`rounded-2xl bg-white p-5 shadow-soft sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-sans text-lg font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl bg-white/70 px-6 py-12 text-center text-plum/75">
      <Inbox aria-hidden="true" className="h-8 w-8 text-lilac-deep" />
      {children}
    </div>
  );
}

export function SuccessNotice({
  children,
  onClose,
}: {
  children: ReactNode;
  onClose?: () => void;
}) {
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-emerald-900"
    >
      <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
      <span className="flex-1">{children}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso"
          className="opacity-70 hover:opacity-100"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </p>
  );
}

/** Casillas con apariencia de chip para elegir varios valores. */
export function ChipGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: readonly T[];
  onChange: (next: T[]) => void;
  error?: string;
}) {
  const errorId = useId();
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = value.includes(option.value);
          return (
            <label
              key={option.value}
              className={`relative cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-plum ${
                checked ? "bg-plum text-white ring-plum" : "bg-white ring-lilac/70 hover:ring-plum"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                onChange={() =>
                  onChange(
                    checked ? value.filter((v) => v !== option.value) : [...value, option.value],
                  )
                }
              />
              {option.label}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-sm font-semibold text-rose-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Interruptor accesible (role="switch"). */
export function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-plum" : "bg-lilac/60"}`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? "translate-x-5" : ""}`}
        />
        <span className="sr-only">{label}</span>
      </button>
      <span>
        <span className="block font-semibold" aria-hidden="true">
          {label}
        </span>
        {hint && <span className="block text-sm text-plum/65">{hint}</span>}
      </span>
    </label>
  );
}

/** Diálogo de confirmación modal. Escape o "Cancelar" lo cierran; el foco entra al abrirse. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  });
  // El foco entra al diálogo solo al abrirse (no en cada render, para no interrumpir la escritura)
  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancelRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-plum-deep/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lift"
      >
        <h2 id={titleId} className="text-2xl">
          {title}
        </h2>
        {children && <div className="mt-3 text-plum/85">{children}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
            Cancelar
          </Button>
          <Button
            onClick={onConfirm}
            disabled={busy}
            className={danger ? "bg-rose-700 hover:bg-rose-800" : ""}
          >
            {busy ? "Guardando…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
