import { describe, expect, it } from "vitest";
import { fitsTime, type MatchCandidate, matchInputSchema, matchTherapists } from "./match";

const base: Omit<MatchCandidate, "slug"> = {
  gender: "female",
  languages: ["es"],
  ageGroups: ["adult"],
  modalities: ["online"],
  offersCouples: false,
  topics: [],
  weeklyAvailability: [{ weekday: 1, start: "09:00", end: "13:00", modality: "online" }],
};

const topic = (slug: string, weight: 1 | 2 | 3) => ({ slug, nameEs: slug, nameEn: slug, weight });

const candidates: MatchCandidate[] = [
  {
    ...base,
    slug: "infancia",
    ageGroups: ["child", "teen"],
    modalities: ["presential"],
    topics: [topic("vida-escolar", 3), topic("ansiedad-estres", 2)],
    weeklyAvailability: [{ weekday: 3, start: "14:00", end: "19:00", modality: "presential" }],
  },
  {
    ...base,
    slug: "ansiedad",
    gender: "male",
    ageGroups: ["teen", "adult"],
    modalities: ["online", "presential"],
    topics: [topic("ansiedad-estres", 3), topic("vida-escolar", 2)],
    weeklyAvailability: [{ weekday: 1, start: "16:00", end: "20:00", modality: "online" }],
  },
  {
    ...base,
    slug: "duelo",
    topics: [topic("duelo-perdidas", 3), topic("ansiedad-estres", 1)],
  },
  {
    ...base,
    slug: "pareja",
    gender: "male",
    modalities: ["presential", "online"],
    offersCouples: true,
    topics: [topic("pareja", 3)],
    weeklyAvailability: [{ weekday: 6, start: "11:00", end: "15:00", modality: "online" }],
  },
  {
    ...base,
    slug: "bilingue",
    languages: ["es", "en"],
    ageGroups: ["teen", "adult"],
    topics: [topic("diversidad", 3), topic("ansiedad-estres", 2)],
  },
];

describe("matchTherapists", () => {
  it("filtra por grupo etario y ordena por puntaje", () => {
    const { results, relaxed } = matchTherapists(candidates, {
      forWhom: "self",
      ageGroup: "teen",
      topics: ["ansiedad-estres"],
    });
    expect(relaxed).toBe(false);
    expect(results.map((r) => r.slug)).toEqual(["ansiedad", "infancia", "bilingue"]);
    expect(results[0]?.score).toBe(100);
  });

  it("explica por qué coincide cada terapeuta", () => {
    const [top] = matchTherapists(candidates, {
      forWhom: "self",
      ageGroup: "teen",
      topics: ["ansiedad-estres"],
      modality: "online",
    }).results;
    expect(top?.slug).toBe("ansiedad");
    expect(top?.reasons).toEqual(
      expect.arrayContaining([
        { type: "topic", value: "ansiedad-estres" },
        { type: "ageGroup", value: "teen" },
        { type: "modality", value: "online" },
      ]),
    );
  });

  it("la modalidad elegida es un filtro obligatorio", () => {
    const { results } = matchTherapists(candidates, {
      forWhom: "child",
      ageGroup: "teen",
      modality: "online",
    });
    expect(results.map((r) => r.slug)).not.toContain("infancia");
  });

  it("la terapia de pareja solo muestra terapeutas que la ofrecen", () => {
    const { results } = matchTherapists(candidates, { forWhom: "couple", ageGroup: "adult" });
    expect(results.map((r) => r.slug)).toEqual(["pareja"]);
    expect(results[0]?.reasons).toContainEqual({ type: "couples" });
  });

  it("un tema más central para el terapeuta suma más puntaje", () => {
    const { results } = matchTherapists(candidates, {
      forWhom: "self",
      ageGroup: "adult",
      topics: ["ansiedad-estres"],
    });
    const score = (slug: string) => results.find((r) => r.slug === slug)?.score ?? 0;
    expect(score("ansiedad")).toBeGreaterThan(score("bilingue"));
    expect(score("bilingue")).toBeGreaterThan(score("duelo"));
  });

  it("sin motivo definido da un puntaje neutro en temas", () => {
    const { results } = matchTherapists(candidates, { forWhom: "self", ageGroup: "adult" });
    expect(results.every((r) => r.score === 23 + 20 + 15 + 10 + 10)).toBe(true);
  });

  it("considera preferencias de género, inglés y horario", () => {
    const { results } = matchTherapists(candidates, {
      forWhom: "self",
      ageGroup: "adult",
      gender: "female",
      englishSessions: true,
      time: "morning",
    });
    expect(results[0]?.slug).toBe("bilingue");
    expect(results[0]?.reasons).toEqual(
      expect.arrayContaining([
        { type: "gender" },
        { type: "english" },
        { type: "time", value: "morning" },
      ]),
    );
  });

  it("si nadie cumple los filtros, muestra opciones aproximadas", () => {
    const { results, relaxed } = matchTherapists(candidates, {
      forWhom: "child",
      ageGroup: "child",
      modality: "online",
    });
    expect(relaxed).toBe(true);
    expect(results.map((r) => r.slug)).toEqual(["infancia"]);
  });

  it("devuelve vacío si no hay nadie para ese grupo etario", () => {
    const outcome = matchTherapists(
      candidates.filter((c) => !c.ageGroups.includes("child")),
      { forWhom: "child", ageGroup: "child" },
    );
    expect(outcome).toEqual({ results: [], relaxed: true });
  });
});

describe("matchInputSchema", () => {
  it("aplica valores por defecto", () => {
    expect(matchInputSchema.parse({ forWhom: "self", ageGroup: "adult" })).toMatchObject({
      topics: [],
      modality: "any",
      gender: "any",
      englishSessions: false,
      time: "any",
    });
  });

  it("acepta como máximo 2 temas y exige adultos para terapia de pareja", () => {
    expect(
      matchInputSchema.safeParse({ forWhom: "self", ageGroup: "adult", topics: ["a", "b", "c"] })
        .success,
    ).toBe(false);
    expect(matchInputSchema.safeParse({ forWhom: "couple", ageGroup: "teen" }).success).toBe(false);
  });
});

describe("fitsTime", () => {
  const morning = [{ weekday: 2, start: "08:00", end: "11:00", modality: null }];
  const evening = [{ weekday: 2, start: "18:00", end: "20:00", modality: null }];
  const saturday = [{ weekday: 6, start: "11:00", end: "14:00", modality: null }];

  it("clasifica las franjas horarias", () => {
    expect(fitsTime(morning, "morning")).toBe(true);
    expect(fitsTime(morning, "afternoon")).toBe(false);
    expect(fitsTime(evening, "afternoon")).toBe(true);
    expect(fitsTime(saturday, "saturday")).toBe(true);
    expect(fitsTime(saturday, "morning")).toBe(false);
  });
});
