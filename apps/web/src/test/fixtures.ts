import type { Testimonial, TherapistDetail, TherapistSummary, Topic } from "@centro-agatha/shared";

export const topicsFixture: Topic[] = [
  { slug: "ansiedad-estres", nameEs: "Ansiedad y estrés", nameEn: "Anxiety and stress" },
  { slug: "duelo-perdidas", nameEs: "Duelo y pérdidas", nameEn: "Grief and loss" },
  { slug: "vida-escolar", nameEs: "Vida escolar y académica", nameEn: "School and academic life" },
];

const base = {
  gender: "female" as const,
  yearsExperience: 7,
  languages: ["es"],
  offersCouples: false,
  isSupervisor: false,
  isDemo: true,
};

export const therapistsFixture: TherapistSummary[] = [
  {
    ...base,
    slug: "camila-fuentealba",
    fullName: "Camila Fuentealba Rojas",
    title: { es: "Psicóloga infanto-juvenil", en: "Child and adolescent psychologist" },
    approach: { es: "Terapia de juego", en: "Play therapy" },
    bio: { es: "Acompaña a niñas y niños.", en: "She supports children." },
    ageGroups: ["child", "teen"],
    modalities: ["presential"],
    avatarUrl: "/avatars/camila-fuentealba.svg",
    topics: [{ ...topicsFixture[2]!, weight: 3 }],
  },
  {
    ...base,
    slug: "daniela-orellana",
    fullName: "Daniela Orellana Paredes",
    title: { es: "Psicóloga clínica · Supervisora", en: "Clinical psychologist · Supervisor" },
    approach: { es: "Humanista-existencial", en: "Humanistic-existential" },
    bio: { es: "Acompaña procesos de duelo.", en: "She supports grief processes." },
    ageGroups: ["adult"],
    modalities: ["online"],
    isSupervisor: true,
    avatarUrl: "/avatars/daniela-orellana.svg",
    topics: [
      { ...topicsFixture[1]!, weight: 3 },
      { ...topicsFixture[0]!, weight: 1 },
    ],
  },
  {
    ...base,
    gender: "male",
    slug: "matias-errazuriz",
    fullName: "Matías Errázuriz Vidal",
    title: { es: "Psicólogo clínico", en: "Clinical psychologist" },
    approach: { es: "Cognitivo-conductual", en: "Cognitive behavioural" },
    bio: { es: "Trabaja con adolescentes.", en: "He works with teens." },
    ageGroups: ["teen", "adult"],
    modalities: ["online", "presential"],
    languages: ["es", "en"],
    avatarUrl: "/avatars/matias-errazuriz.svg",
    topics: [{ ...topicsFixture[0]!, weight: 3 }],
  },
];

export const therapistDetailFixture: TherapistDetail = {
  ...therapistsFixture[1]!,
  weeklyAvailability: [
    { weekday: 1, start: "09:00", end: "13:00", modality: "online" },
    { weekday: 3, start: "09:00", end: "13:00", modality: "online" },
  ],
};

export const testimonialsFixture: Testimonial[] = [
  { text: "Me sentí escuchada.", authorAlias: "C., 34 años", isDemo: true },
];
