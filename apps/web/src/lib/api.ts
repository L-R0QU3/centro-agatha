import { healthResponseSchema, type HealthResponse } from "@centro-agatha/shared";

/** Base de la API: vacía = mismo origen (proxy de Vite en dev, rewrite de Vercel/nginx en prod). */
const API_BASE = import.meta.env.VITE_API_URL ?? "";

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`, { signal });
  // 503 también trae un cuerpo válido (BD caída): lo validamos igual
  const data: unknown = await res.json();
  return healthResponseSchema.parse(data);
}
