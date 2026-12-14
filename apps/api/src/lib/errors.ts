import type { ErrorRequestHandler, RequestHandler } from "express";

/** Error con código HTTP que las rutas pueden lanzar a propósito. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "ERROR",
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: `Ruta no encontrada: ${req.path}` } });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  // JSON mal formado en el body
  if (err instanceof SyntaxError && "body" in err) {
    res
      .status(400)
      .json({ error: { code: "INVALID_JSON", message: "El cuerpo no es JSON válido" } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Error interno del servidor" } });
};
