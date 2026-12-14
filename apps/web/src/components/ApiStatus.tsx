import type { HealthResponse } from "@centro-agatha/shared";
import { useEffect, useState } from "react";
import { fetchHealth } from "../lib/api";

type State = { kind: "loading" } | { kind: "ready"; health: HealthResponse } | { kind: "error" };

/** Indicador del estado de la API y la base de datos (útil para verificar la fase 0). */
export function ApiStatus() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then((health) => setState({ kind: "ready", health }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setState({ kind: "error" });
      });
    return () => controller.abort();
  }, []);

  if (state.kind === "loading") {
    return <StatusPill tone="neutral" label="Conectando con la API…" />;
  }
  if (state.kind === "error") {
    return <StatusPill tone="bad" label="API no disponible" />;
  }
  const { health } = state;
  return (
    <StatusPill
      tone={health.db === "up" ? "good" : "warn"}
      label={`API v${health.version} · base de datos ${health.db === "up" ? "conectada" : "sin conexión"}`}
    />
  );
}

const toneClasses = {
  neutral: "bg-white text-plum",
  good: "bg-emerald-50 text-emerald-800",
  warn: "bg-amber-50 text-amber-800",
  bad: "bg-rose-50 text-rose-800",
} as const;

const dotClasses = {
  neutral: "bg-lilac animate-pulse",
  good: "bg-emerald-500",
  warn: "bg-amber-500",
  bad: "bg-rose-500",
} as const;

function StatusPill({ tone, label }: { tone: keyof typeof toneClasses; label: string }) {
  return (
    <p
      role="status"
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm shadow-sm ${toneClasses[tone]}`}
    >
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${dotClasses[tone]}`} />
      {label}
    </p>
  );
}
