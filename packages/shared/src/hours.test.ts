import { describe, expect, it } from "vitest";
import { isWithinOpeningHours, timeToMinutes } from "./hours";

describe("timeToMinutes", () => {
  it("convierte HH:MM y HH:MM:SS", () => {
    expect(timeToMinutes("08:00")).toBe(480);
    expect(timeToMinutes("20:30:00")).toBe(1230);
  });

  it("rechaza formatos inválidos", () => {
    expect(() => timeToMinutes("8:00")).toThrow();
    expect(() => timeToMinutes("25:00")).toThrow();
  });
});

describe("isWithinOpeningHours", () => {
  it("acepta un bloque dentro del horario de lunes", () => {
    expect(isWithinOpeningHours(1, "09:00", "13:00")).toBe(true);
  });

  it("acepta un bloque que termina justo al cierre", () => {
    expect(isWithinOpeningHours(5, "18:00", "20:00")).toBe(true);
  });

  it("rechaza un bloque que se sale del horario", () => {
    expect(isWithinOpeningHours(1, "19:00", "21:00")).toBe(false);
    expect(isWithinOpeningHours(6, "10:00", "12:00")).toBe(false);
  });

  it("rechaza el domingo (centro cerrado)", () => {
    expect(isWithinOpeningHours(0, "10:00", "12:00")).toBe(false);
  });

  it("rechaza rangos invertidos", () => {
    expect(isWithinOpeningHours(2, "12:00", "10:00")).toBe(false);
  });
});
