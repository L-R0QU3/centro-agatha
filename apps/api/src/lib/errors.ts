import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";

export interface ErrorDetail {
  path: string;
  message: string;
}

/** Error con código HTTP que las rutas pueden lanzar a propósito. */
export class HttpError extends Error {
  constructor(
    public readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 422 | 429 | 500 | 503,
    message: string,
    public readonly code = "ERROR",
    public readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export class NotFoundError extends HttpError {
  constructor(message = "Recurso no encontrado") {
    super(404, message, "NOT_FOUND");
  }
}

export function zodDetails(error: ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.join(".") || "(raíz)",
    message: issue.message,
  }));
}

const json = (c: Context, status: number, code: string, message: string, details?: ErrorDetail[]) =>
  c.json({ error: { code, message, ...(details ? { details } : {}) } }, status as 400);

/** 404 en formato JSON para rutas /api inexistentes. */
export const notFoundHandler = (c: Context) =>
  json(c, 404, "NOT_FOUND", `Ruta no encontrada: ${c.req.path}`);

/** Manejador central de errores: siempre responde { error: { code, message, details? } }. */
export function errorHandler(err: Error, c: Context): Response {
  if (err instanceof HttpError) return json(c, err.status, err.code, err.message, err.details);
  if (err instanceof ZodError) {
    return json(c, 400, "VALIDATION_ERROR", "Datos inválidos", zodDetails(err));
  }
  if (err instanceof SyntaxError)
    return json(c, 400, "INVALID_JSON", "El cuerpo no es JSON válido");
  if (err instanceof HTTPException) return json(c, err.status, "HTTP_ERROR", err.message);
  console.error(err);
  return json(c, 500, "INTERNAL", "Error interno del servidor");
}
