import { ApiRequestError } from "../lib/api";

export type PathErrors = Record<string, string>;

/** Convierte issues de Zod (cliente) o el detalle de la API en { "title.es": "mensaje" }. */
export function pathErrors(
  issues: { path: PropertyKey[] | string; message: string }[],
): PathErrors {
  const out: PathErrors = {};
  for (const issue of issues) {
    const key = Array.isArray(issue.path) ? issue.path.map(String).join(".") : String(issue.path);
    out[key] ??= issue.message;
  }
  return out;
}

/** Mensaje general y errores por campo a partir de un error de la API. */
export function describeError(error: unknown): { message?: string; fields: PathErrors } {
  if (!error) return { fields: {} };
  if (error instanceof ApiRequestError) {
    return {
      message: error.details.length ? "Revisa los campos marcados." : error.message,
      fields: pathErrors(error.details),
    };
  }
  return { message: "No pudimos conectar con el servidor.", fields: {} };
}
