import { describe, expect, it } from "vitest";
import {
  appointmentUpdateSchema,
  availabilityInputSchema,
  canTransition,
  readingMinutes,
  therapistInputSchema,
} from "./admin";

describe("transiciones de citas", () => {
  it("solo permite avanzar por el flujo pendiente → confirmada → realizada", () => {
    expect(canTransition("pending", "confirmed")).toBe(true);
    expect(canTransition("pending", "completed")).toBe(false);
    expect(canTransition("confirmed", "completed")).toBe(true);
    expect(canTransition("cancelled", "confirmed")).toBe(false);
  });

  it("exige motivo al cancelar", () => {
    expect(appointmentUpdateSchema.safeParse({ status: "cancelled" }).success).toBe(false);
    expect(
      appointmentUpdateSchema.safeParse({ status: "cancelled", cancelReason: "Paciente avisó" })
        .success,
    ).toBe(true);
  });
});

describe("horario semanal", () => {
  const rule = (weekday: number, startTime: string, endTime: string) => ({
    weekday,
    startTime,
    endTime,
    modality: null,
  });

  it("rechaza bloques solapados del mismo día", () => {
    const result = availabilityInputSchema.safeParse({
      rules: [rule(1, "09:00", "13:00"), rule(1, "12:00", "15:00"), rule(2, "12:00", "15:00")],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["rules", 1, "startTime"]);
  });

  it("acepta bloques contiguos y rechaza horas invertidas", () => {
    expect(
      availabilityInputSchema.safeParse({
        rules: [rule(1, "09:00", "13:00"), rule(1, "13:00", "15:00")],
      }).success,
    ).toBe(true);
    expect(availabilityInputSchema.safeParse({ rules: [rule(1, "15:00", "09:00")] }).success).toBe(
      false,
    );
  });
});

describe("terapeuta", () => {
  it("solo admite avatares ilustrados de la lista", () => {
    const base = {
      slug: "nueva-terapeuta",
      fullName: "Nueva Terapeuta",
      title: { es: "Psicóloga", en: "Psychologist" },
      approach: { es: "Integrativo", en: "Integrative" },
      bio: { es: "Biografía de demostración suficiente.", en: "Demo biography long enough." },
      gender: "female",
      yearsExperience: 3,
      languages: ["es"],
      ageGroups: ["adult"],
      modalities: ["online"],
      offersCouples: false,
      isSupervisor: false,
      isActive: true,
      topics: [],
    };
    expect(
      therapistInputSchema.safeParse({ ...base, avatarUrl: "/avatars/placeholder.svg" }).success,
    ).toBe(true);
    expect(
      therapistInputSchema.safeParse({ ...base, avatarUrl: "https://example.com/foto.jpg" })
        .success,
    ).toBe(false);
  });
});

it("estima minutos de lectura", () => {
  expect(readingMinutes("hola")).toBe(1);
  expect(readingMinutes("palabra ".repeat(1000))).toBe(5);
});
