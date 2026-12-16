import { ApiRequestError } from "./api";

export type FieldErrors = Partial<Record<string, string>>;

/**
 * Traduce errores (de Zod en el cliente o del detalle de la API) a mensajes por campo.
 * `fieldMap` asocia la ruta del error con la clave de traducción del mensaje.
 */
export function collectFieldErrors(
  issues: { path: string; message: string }[],
  fieldMap: Record<string, string>,
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.split(".")[0] ?? issue.path;
    if (!errors[key]) errors[key] = fieldMap[key] ?? issue.message;
  }
  return errors;
}

/** Mensaje general para un error de envío (red, rate limit, etc.). */
export function submitErrorMessage(
  error: unknown,
  t: (key: "forms.errors.rateLimited" | "forms.errors.network" | "forms.errors.generic") => string,
): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 429) return t("forms.errors.rateLimited");
    if (error.details.length > 0) return t("forms.errors.generic");
    if (error.status < 500) return error.message;
  }
  return t("forms.errors.network");
}
