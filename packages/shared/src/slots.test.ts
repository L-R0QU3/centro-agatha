import { describe, expect, it } from "vitest";
import { findSlot, generateSlots, type SlotRule } from "./slots";

// Lunes 14 de diciembre de 2026, 10:00 en Santiago (UTC-3)
const NOW = new Date("2026-12-14T13:00:00Z");

const rule = (overrides: Partial<SlotRule> = {}): SlotRule => ({
  weekday: 2, // martes
  start: "09:00",
  end: "13:00",
  modality: "online",
  slotMinutes: 50,
  bufferMinutes: 10,
  ...overrides,
});

const base = {
  therapistModalities: ["online" as const, "presential" as const],
  exceptions: [],
  busy: [],
  now: NOW,
  days: 7,
};

describe("generateSlots", () => {
  it("genera bloques de 50 minutos + 10 de descanso dentro del horario", () => {
    const days = generateSlots({ ...base, rules: [rule()] });
    const tuesday = days.find((d) => d.date === "2026-12-15");
    expect(tuesday?.slots.map((s) => s.time)).toEqual(["09:00", "10:00", "11:00", "12:00"]);
    // 09:00 en Santiago (verano, UTC-3) = 12:00 UTC
    expect(tuesday?.slots[0]).toMatchObject({
      startsAt: "2026-12-15T12:00:00.000Z",
      endsAt: "2026-12-15T12:50:00.000Z",
      modalities: ["online"],
    });
  });

  it("devuelve un día por fecha, también los que no tienen bloques", () => {
    const days = generateSlots({ ...base, rules: [rule()] });
    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({ date: "2026-12-14", weekday: 1, slots: [] });
  });

  it("respeta la anticipación mínima (12 horas)", () => {
    // Martes 15 a las 05:00 Santiago: los bloques antes de las 17:00 del mismo día no sirven
    const now = new Date("2026-12-15T08:00:00Z");
    const days = generateSlots({ ...base, now, rules: [rule()] });
    expect(days.find((d) => d.date === "2026-12-15")?.slots).toEqual([]);
  });

  it("omite los días de excepción (vacaciones)", () => {
    const days = generateSlots({ ...base, exceptions: ["2026-12-15"], rules: [rule()] });
    expect(days.find((d) => d.date === "2026-12-15")?.slots).toEqual([]);
  });

  it("omite los bloques que se solapan con citas tomadas", () => {
    const days = generateSlots({
      ...base,
      rules: [rule()],
      busy: [
        { startsAt: new Date("2026-12-15T13:30:00Z"), endsAt: new Date("2026-12-15T14:20:00Z") },
      ],
    });
    // 10:30–11:20 Santiago tapa los bloques de 10:00 y 11:00
    expect(days.find((d) => d.date === "2026-12-15")?.slots.map((s) => s.time)).toEqual([
      "09:00",
      "12:00",
    ]);
  });

  it("filtra por modalidad y usa las del terapeuta si la regla no define una", () => {
    const rules = [rule({ modality: null })];
    const all = generateSlots({ ...base, rules });
    expect(all.find((d) => d.date === "2026-12-15")?.slots[0]?.modalities).toEqual([
      "online",
      "presential",
    ]);
    const presential = generateSlots({ ...base, rules: [rule()], modality: "presential" });
    expect(presential.every((d) => d.slots.length === 0)).toBe(true);
  });

  it("agrupa un mismo horario que viene de dos reglas", () => {
    const days = generateSlots({
      ...base,
      rules: [rule(), rule({ modality: "presential" })],
    });
    expect(days.find((d) => d.date === "2026-12-15")?.slots[0]?.modalities).toEqual([
      "online",
      "presential",
    ]);
  });

  it("calcula bien la hora en invierno (UTC-4)", () => {
    const winterNow = new Date("2026-07-06T13:00:00Z"); // lunes 6 de julio
    const days = generateSlots({ ...base, now: winterNow, rules: [rule()] });
    const tuesday = days.find((d) => d.date === "2026-07-07");
    expect(tuesday?.slots[0]?.startsAt).toBe("2026-07-07T13:00:00.000Z");
  });

  it("nunca genera más de 30 días", () => {
    expect(generateSlots({ ...base, days: 90, rules: [rule()] })).toHaveLength(30);
  });

  it("findSlot encuentra un bloque exacto", () => {
    const days = generateSlots({ ...base, rules: [rule()] });
    expect(findSlot(days, "2026-12-15T13:00:00.000Z")?.time).toBe("10:00");
    expect(findSlot(days, "2026-12-15T13:05:00.000Z")).toBeUndefined();
  });
});
