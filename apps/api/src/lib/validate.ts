import type { z } from "zod";
import { HttpError, zodDetails } from "./errors";

/**
 * Valida datos de entrada (query, params o body) con un esquema Zod.
 * Si fallan, lanza un 400 con el detalle de cada campo.
 */
export function parseInput<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, "Datos inválidos", "VALIDATION_ERROR", zodDetails(result.error));
  }
  return result.data;
}
