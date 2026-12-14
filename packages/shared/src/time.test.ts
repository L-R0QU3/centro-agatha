import { describe, expect, it } from "vitest";
import {
  addDaysToDate,
  getTimeZoneOffsetMinutes,
  toZonedParts,
  weekdayOfDate,
  zonedTimeToUtc,
} from "./time";

describe("zona horaria America/Santiago", () => {
  it("usa UTC-3 en verano (diciembre)", () => {
    expect(getTimeZoneOffsetMinutes(new Date("2026-12-14T12:00:00Z"))).toBe(-180);
    expect(zonedTimeToUtc("2026-12-14", "10:00").toISOString()).toBe("2026-12-14T13:00:00.000Z");
  });

  it("usa UTC-4 en invierno (julio)", () => {
    expect(getTimeZoneOffsetMinutes(new Date("2026-07-01T12:00:00Z"))).toBe(-240);
    expect(zonedTimeToUtc("2026-07-01", "10:00").toISOString()).toBe("2026-07-01T14:00:00.000Z");
  });

  it("ida y vuelta: UTC → partes locales", () => {
    const instant = zonedTimeToUtc("2026-12-18", "17:30");
    expect(toZonedParts(instant)).toEqual({ date: "2026-12-18", time: "17:30", weekday: 5 });
  });

  it("toZonedParts cambia de día cuando corresponde", () => {
    // 02:00 UTC del 15 = 23:00 del 14 en Santiago (UTC-3)
    expect(toZonedParts(new Date("2026-12-15T02:00:00Z")).date).toBe("2026-12-14");
  });

  it("rechaza formatos inválidos", () => {
    expect(() => zonedTimeToUtc("14-12-2026", "10:00")).toThrow();
  });
});

describe("aritmética de fechas", () => {
  it("suma días cruzando meses y años", () => {
    expect(addDaysToDate("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDaysToDate("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("calcula el día de la semana", () => {
    expect(weekdayOfDate("2026-12-14")).toBe(1); // lunes
    expect(weekdayOfDate("2026-12-19")).toBe(6); // sábado
  });
});
