import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

/** Error con código HTTP que las rutas pueden lanzar a propósito. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "ERROR",
    public readonly details?: { path: string; message: string }[],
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

export function zodDetails(error: ZodError): { path: string; message: string }[] {
  return error.issues.map((issue) => ({
    path: issue.path.join(".") || "(raíz)",
    message: issue.message,
  }));
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: `Ruta no encontrada: ${req.path}` } });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "Datos inválidos", details: zodDetails(err) },
    });
    return;
  }
  // JSON mal formado en el body
  if (err instanceof SyntaxError && "body" in err) {
    res
      .status(400)
      .json({ error: { code: "INVALID_JSON", message: "El cuerpo no es JSON válido" } });
    return;
  }
  // Body demasiado grande (límite de express.json)
  if ((err as { type?: string }).type === "entity.too.large") {
    res
      .status(413)
      .json({ error: { code: "PAYLOAD_TOO_LARGE", message: "El cuerpo es demasiado grande" } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Error interno del servidor" } });
};
