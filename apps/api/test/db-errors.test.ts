import { describe, expect, it } from "vitest";
import { explainDbError } from "../src/lib/db";

const url = "postgres://agatha:x@localhost:5433/centro_agatha";

describe("explainDbError", () => {
  it("sugiere otro PostgreSQL en el puerto cuando falla la autenticación", () => {
    const hint = explainDbError({ code: "28P01" }, url);
    expect(hint).toMatch(/OTRO PostgreSQL/);
    expect(hint).toMatch(/findstr :5433/);
  });

  it("encuentra el código aunque venga envuelto en cause (Drizzle)", () => {
    expect(explainDbError({ cause: { code: "ECONNREFUSED" } }, url)).toMatch(/pnpm db:up/);
  });

  it("explica cuando la base de datos no existe", () => {
    expect(explainDbError({ code: "3D000" }, url)).toMatch(/no existe/);
  });

  it("devuelve undefined para errores que no son de conexión", () => {
    expect(explainDbError({ code: "23505" }, url)).toBeUndefined();
    expect(explainDbError(new Error("x"), url)).toBeUndefined();
  });
});
