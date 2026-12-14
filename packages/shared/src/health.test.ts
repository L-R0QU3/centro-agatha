import { describe, expect, it } from "vitest";
import { healthResponseSchema } from "./health";

describe("healthResponseSchema", () => {
  it("acepta una respuesta válida", () => {
    const parsed = healthResponseSchema.safeParse({
      status: "ok",
      service: "centro-agatha-api",
      version: "0.1.0",
      db: "up",
      uptimeSeconds: 12.5,
      timestamp: new Date().toISOString(),
    });
    expect(parsed.success).toBe(true);
  });

  it("rechaza un estado desconocido", () => {
    const parsed = healthResponseSchema.safeParse({
      status: "broken",
      service: "centro-agatha-api",
      version: "0.1.0",
      db: "up",
      uptimeSeconds: 1,
      timestamp: new Date().toISOString(),
    });
    expect(parsed.success).toBe(false);
  });
});
