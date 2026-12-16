import type {
  BlogCategory,
  BlogPost,
  BlogPostSummary,
  MatchResponse,
  SlotsResponse,
  Testimonial,
  TherapistDetail,
  TherapistSummary,
  Topic,
} from "@centro-agatha/shared";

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

// ---------------------------------------------------------------------------
// Agenda, blog y match (Fases 4, 5 y 7)
// ---------------------------------------------------------------------------

const slot = (date: string, time: string, modalities: ("online" | "presential")[]) => {
  // Horario de verano de Chile continental: UTC-3
  const [h, m] = time.split(":").map(Number) as [number, number];
  const start = new Date(`${date}T00:00:00.000Z`);
  start.setUTCHours(h + 3, m);
  const end = new Date(start.getTime() + 50 * 60_000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString(), time, modalities };
};

export const slotsFixture: SlotsResponse = {
  therapistSlug: "matias-errazuriz",
  timezone: "America/Santiago",
  days: [
    {
      date: "2027-01-11",
      weekday: 1,
      slots: [slot("2027-01-11", "10:00", ["online"]), slot("2027-01-11", "11:00", ["online"])],
    },
    { date: "2027-01-12", weekday: 2, slots: [] },
    { date: "2027-01-13", weekday: 3, slots: [slot("2027-01-13", "17:00", ["online"])] },
  ],
};

export const blogCategoriesFixture: BlogCategory[] = [
  { slug: "bienestar", nameEs: "Bienestar", nameEn: "Wellbeing", postCount: 2 },
  { slug: "crianza", nameEs: "Crianza", nameEn: "Parenting", postCount: 1 },
];

export const blogPostsFixture: BlogPostSummary[] = [
  {
    slug: "cuidar-el-sueno",
    title: "Cuidar el sueño también es cuidar la mente",
    excerpt: "Hábitos simples para descansar mejor.",
    coverUrl: null,
    readingMinutes: 4,
    publishedAt: "2026-11-20T12:00:00.000Z",
    isDemo: true,
    category: { slug: "bienestar", nameEs: "Bienestar", nameEn: "Wellbeing" },
    author: { slug: "daniela-orellana", fullName: "Daniela Orellana Paredes" },
  },
  {
    slug: "pantallas-en-casa",
    title: "Pantallas en casa: acuerdos posibles",
    excerpt: "Ideas para conversar sobre el uso de pantallas en familia.",
    coverUrl: null,
    readingMinutes: 5,
    publishedAt: "2026-11-10T12:00:00.000Z",
    isDemo: true,
    category: { slug: "crianza", nameEs: "Crianza", nameEn: "Parenting" },
    author: null,
  },
];

export const blogPostFixture: BlogPost = {
  ...blogPostsFixture[0]!,
  contentMd:
    "## Una rutina amable\n\nDormir bien **no es un lujo**.\n\n- Horario regular\n- Menos pantallas de noche\n\n<script>alert('x')</script>",
};

export const matchFixture: MatchResponse = {
  relaxed: false,
  results: [
    {
      score: 88,
      reasons: [
        { type: "topic", value: "ansiedad-estres" },
        { type: "ageGroup", value: "teen" },
        { type: "modality", value: "online" },
      ],
      therapist: therapistsFixture[2]!,
    },
    {
      score: 54,
      reasons: [{ type: "ageGroup", value: "teen" }],
      therapist: therapistsFixture[0]!,
    },
  ],
};
