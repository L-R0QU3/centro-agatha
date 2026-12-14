/**
 * DATOS DE DEMOSTRACIÓN — todo lo de este archivo es ficticio.
 * Los terapeutas, testimonios y artículos son inventados para el portafolio y no corresponden
 * a personas reales ni al equipo real de Centro Agatha.
 */
import type { AgeGroup, Modality, TherapistGender, Weekday } from "@centro-agatha/shared";

export interface SeedTopic {
  slug: string;
  nameEs: string;
  nameEn: string;
}

export const TOPICS: SeedTopic[] = [
  { slug: "ansiedad-estres", nameEs: "Ansiedad y estrés", nameEn: "Anxiety and stress" },
  { slug: "estado-de-animo", nameEs: "Estado de ánimo", nameEn: "Mood" },
  { slug: "duelo-perdidas", nameEs: "Duelo y pérdidas", nameEn: "Grief and loss" },
  { slug: "pareja", nameEs: "Relaciones de pareja", nameEn: "Couple relationships" },
  { slug: "familia-crianza", nameEs: "Familia y crianza", nameEn: "Family and parenting" },
  {
    slug: "autoestima-identidad",
    nameEs: "Autoestima e identidad",
    nameEn: "Self-esteem and identity",
  },
  {
    slug: "emociones-infancia",
    nameEs: "Emociones en la infancia",
    nameEn: "Emotions in childhood",
  },
  { slug: "vida-escolar", nameEs: "Vida escolar y académica", nameEn: "School and academic life" },
  { slug: "trabajo-agotamiento", nameEs: "Trabajo y agotamiento", nameEn: "Work and burnout" },
  {
    slug: "diversidad",
    nameEs: "Diversidad sexual y de género",
    nameEn: "Sexual and gender diversity",
  },
  {
    slug: "crisis-vitales",
    nameEs: "Cambios y crisis vitales",
    nameEn: "Life changes and transitions",
  },
];

export interface SeedAvailability {
  weekdays: Weekday[];
  start: string;
  end: string;
  modality: Modality | null;
}

export interface SeedTherapist {
  slug: string;
  fullName: string;
  title: { es: string; en: string };
  gender: TherapistGender;
  approach: { es: string; en: string };
  bioEs: string;
  bioEn: string;
  yearsExperience: number;
  languages: string[];
  ageGroups: AgeGroup[];
  modalities: Modality[];
  offersCouples: boolean;
  isSupervisor: boolean;
  /** slug del tema → peso 1–3 */
  topics: Record<string, 1 | 2 | 3>;
  availability: SeedAvailability[];
}

export const THERAPISTS: SeedTherapist[] = [
  {
    slug: "camila-fuentealba",
    fullName: "Camila Fuentealba Rojas",
    title: { es: "Psicóloga infanto-juvenil", en: "Child and adolescent psychologist" },
    gender: "female",
    approach: {
      es: "Terapia de juego y enfoque sistémico",
      en: "Play therapy and systemic approach",
    },
    bioEs:
      "Acompaña a niñas, niños y adolescentes a través del juego, el dibujo y la conversación, " +
      "siempre en alianza con sus familias. Trabaja temas como la ansiedad infantil, las dificultades " +
      "escolares y la regulación emocional. Ofrece sesiones de orientación a madres, padres y " +
      "cuidadores para acompañar el proceso en casa.",
    bioEn:
      "She supports children and teenagers through play, drawing and conversation, always working " +
      "together with their families. Her work covers childhood anxiety, school difficulties and " +
      "emotional regulation, and she offers guidance sessions for parents and caregivers.",
    yearsExperience: 7,
    languages: ["es"],
    ageGroups: ["child", "teen"],
    modalities: ["presential"],
    offersCouples: false,
    isSupervisor: false,
    topics: {
      "emociones-infancia": 3,
      "vida-escolar": 3,
      "familia-crianza": 3,
      "ansiedad-estres": 2,
      "autoestima-identidad": 1,
    },
    availability: [
      { weekdays: [1, 3, 5], start: "14:00", end: "19:00", modality: "presential" },
      { weekdays: [6], start: "11:00", end: "14:00", modality: "presential" },
    ],
  },
  {
    slug: "matias-errazuriz",
    fullName: "Matías Errázuriz Vidal",
    title: { es: "Psicólogo clínico", en: "Clinical psychologist" },
    gender: "male",
    approach: { es: "Terapia cognitivo-conductual", en: "Cognitive behavioural therapy" },
    bioEs:
      "Trabaja con adolescentes y adultos jóvenes que atraviesan momentos de ansiedad, crisis de " +
      "pánico o estrés académico. Su estilo es cercano y práctico: junto a cada consultante define " +
      "objetivos claros y herramientas concretas para el día a día, sin perder de vista la historia " +
      "de cada persona.",
    bioEn:
      "He works with teenagers and young adults going through anxiety, panic attacks or academic " +
      "stress. His style is warm and practical: together with each client he sets clear goals and " +
      "builds concrete everyday tools, without losing sight of each person's story.",
    yearsExperience: 6,
    languages: ["es"],
    ageGroups: ["teen", "adult"],
    modalities: ["online", "presential"],
    offersCouples: false,
    isSupervisor: false,
    topics: {
      "ansiedad-estres": 3,
      "vida-escolar": 2,
      "autoestima-identidad": 2,
      "estado-de-animo": 2,
    },
    availability: [
      { weekdays: [2, 4], start: "09:00", end: "13:00", modality: "presential" },
      { weekdays: [1, 3], start: "16:00", end: "20:00", modality: "online" },
    ],
  },
  {
    slug: "daniela-orellana",
    fullName: "Daniela Orellana Paredes",
    title: { es: "Psicóloga clínica · Supervisora", en: "Clinical psychologist · Supervisor" },
    gender: "female",
    approach: { es: "Enfoque humanista-existencial", en: "Humanistic-existential approach" },
    bioEs:
      "Acompaña a personas adultas en procesos de duelo, crisis vitales y búsqueda de sentido. " +
      "Entiende la terapia como un encuentro donde cada persona puede reconciliarse con su historia. " +
      "Además, coordina la supervisión clínica del equipo, lo que permite abordar cada caso de manera " +
      "complementaria.",
    bioEn:
      "She supports adults through grief, life crises and the search for meaning, understanding " +
      "therapy as an encounter where each person can make peace with their own story. She also leads " +
      "the team's clinical supervision.",
    yearsExperience: 14,
    languages: ["es"],
    ageGroups: ["adult"],
    modalities: ["online"],
    offersCouples: false,
    isSupervisor: true,
    topics: {
      "duelo-perdidas": 3,
      "crisis-vitales": 3,
      "estado-de-animo": 2,
      "ansiedad-estres": 1,
    },
    availability: [{ weekdays: [1, 2, 3, 4], start: "09:00", end: "13:00", modality: "online" }],
  },
  {
    slug: "ignacio-barrientos",
    fullName: "Ignacio Barrientos Soto",
    title: {
      es: "Psicólogo · Terapeuta familiar y de pareja",
      en: "Psychologist · Family and couples therapist",
    },
    gender: "male",
    approach: { es: "Enfoque sistémico relacional", en: "Relational systemic approach" },
    bioEs:
      "Acompaña a parejas y familias que buscan comunicarse mejor, atravesar conflictos o adaptarse " +
      "a nuevas etapas, como la llegada de un hijo o una separación. También atiende a adultos que " +
      "quieren revisar sus formas de relacionarse.",
    bioEn:
      "He works with couples and families who want to communicate better, work through conflict or " +
      "adapt to new stages such as a new child or a separation. He also sees adults who want to " +
      "reflect on how they relate to others.",
    yearsExperience: 10,
    languages: ["es"],
    ageGroups: ["adult"],
    modalities: ["presential", "online"],
    offersCouples: true,
    isSupervisor: false,
    topics: {
      pareja: 3,
      "familia-crianza": 3,
      "crisis-vitales": 1,
    },
    availability: [
      { weekdays: [2, 4], start: "15:00", end: "20:00", modality: "presential" },
      { weekdays: [6], start: "11:00", end: "15:00", modality: "online" },
    ],
  },
  {
    slug: "antonia-valdivia",
    fullName: "Antonia Valdivia Muñoz",
    title: { es: "Psicóloga clínica", en: "Clinical psychologist" },
    gender: "female",
    approach: {
      es: "Enfoque afirmativo e integrativo",
      en: "Affirmative and integrative approach",
    },
    bioEs:
      "Acompaña a adolescentes y adultos en temas de identidad, autoestima y diversidad sexual y de " +
      "género, desde un espacio seguro y libre de juicios. También atiende en inglés, lo que facilita " +
      "el acompañamiento a personas extranjeras o que se sienten más cómodas en ese idioma.",
    bioEn:
      "She supports teenagers and adults with identity, self-esteem and sexual and gender diversity, " +
      "in a safe and non-judgmental space. She also offers therapy in English, for people who feel " +
      "more comfortable in that language.",
    yearsExperience: 8,
    languages: ["es", "en"],
    ageGroups: ["teen", "adult"],
    modalities: ["online", "presential"],
    offersCouples: false,
    isSupervisor: false,
    topics: {
      diversidad: 3,
      "autoestima-identidad": 3,
      "ansiedad-estres": 2,
      "estado-de-animo": 1,
    },
    availability: [
      { weekdays: [3, 5], start: "10:00", end: "14:00", modality: "online" },
      { weekdays: [4], start: "16:00", end: "20:00", modality: "presential" },
    ],
  },
  {
    slug: "felipe-carrasco",
    fullName: "Felipe Carrasco Lagos",
    title: { es: "Psicólogo clínico", en: "Clinical psychologist" },
    gender: "male",
    approach: {
      es: "Mindfulness y terapia de aceptación y compromiso (ACT)",
      en: "Mindfulness and acceptance and commitment therapy (ACT)",
    },
    bioEs:
      "Acompaña a adultos que viven estrés laboral, agotamiento o dificultades para regular sus " +
      "emociones. Integra prácticas de atención plena con herramientas para actuar según los propios " +
      "valores. Atiende online temprano y al final del día, pensando en quienes trabajan.",
    bioEn:
      "He supports adults dealing with work stress, burnout or difficulty regulating emotions, " +
      "combining mindfulness practices with tools to act according to one's own values. He offers " +
      "early-morning and evening online sessions for people who work.",
    yearsExperience: 9,
    languages: ["es"],
    ageGroups: ["adult"],
    modalities: ["online"],
    offersCouples: false,
    isSupervisor: false,
    topics: {
      "trabajo-agotamiento": 3,
      "ansiedad-estres": 2,
      "estado-de-animo": 2,
      "crisis-vitales": 1,
    },
    availability: [
      { weekdays: [1, 2, 4], start: "08:00", end: "11:00", modality: "online" },
      { weekdays: [1, 2, 4], start: "18:00", end: "20:00", modality: "online" },
    ],
  },
];

export const BLOG_CATEGORIES = [
  { slug: "bienestar-emocional", nameEs: "Bienestar emocional", nameEn: "Emotional wellbeing" },
  { slug: "crianza-familia", nameEs: "Crianza y familia", nameEn: "Parenting and family" },
  { slug: "estres-vida-diaria", nameEs: "Estrés y vida diaria", nameEn: "Stress and daily life" },
  { slug: "primeros-pasos", nameEs: "Primeros pasos en terapia", nameEn: "Starting therapy" },
] as const;

const DEMO_NOTE =
  "\n\n---\n\n*Artículo de demostración para un proyecto de portafolio. Es contenido general y " +
  "no reemplaza una consulta con un profesional de la salud mental.*";

export interface SeedPost {
  slug: string;
  title: string;
  excerpt: string;
  contentMd: string;
  category: (typeof BLOG_CATEGORIES)[number]["slug"];
  authorSlug: string;
  readingMinutes: number;
  /** días hacia atrás desde hoy */
  publishedDaysAgo: number;
}

export const POSTS: SeedPost[] = [
  {
    slug: "como-saber-si-necesito-terapia",
    title: "¿Cómo saber si es momento de empezar terapia?",
    excerpt:
      "No hace falta estar en crisis para pedir ayuda. Algunas señales que pueden indicar que es un buen momento.",
    category: "primeros-pasos",
    authorSlug: "daniela-orellana",
    readingMinutes: 4,
    publishedDaysAgo: 3,
    contentMd:
      "Muchas personas piensan que la terapia es solo para momentos de crisis. En realidad, también " +
      "es un espacio para conocerse, ordenar ideas y prevenir que el malestar crezca.\n\n" +
      "## Algunas señales a considerar\n\n" +
      "- Sientes que un problema se repite y no logras salir de él.\n" +
      "- Tu ánimo, tu sueño o tu energía han cambiado durante varias semanas.\n" +
      "- Te cuesta disfrutar actividades que antes te gustaban.\n" +
      "- Las personas cercanas notan que algo te pasa.\n\n" +
      "## Dar el primer paso\n\n" +
      "No necesitas saber exactamente qué te pasa para consultar. Parte del trabajo terapéutico es " +
      "justamente ponerle palabras a eso que cuesta nombrar. Si tienes dudas sobre con quién empezar, " +
      "una conversación breve de orientación puede ayudarte a elegir." +
      DEMO_NOTE,
  },
  {
    slug: "respiracion-para-momentos-de-estres",
    title: "Tres pausas breves para momentos de estrés",
    excerpt:
      "Pequeñas prácticas de un minuto que puedes hacer en el trabajo, en la micro o antes de dormir.",
    category: "estres-vida-diaria",
    authorSlug: "felipe-carrasco",
    readingMinutes: 3,
    publishedDaysAgo: 10,
    contentMd:
      "El estrés es una respuesta natural del cuerpo, pero cuando se mantiene en el tiempo afecta " +
      "nuestro descanso y nuestra concentración. Estas pausas no eliminan el estrés, pero ayudan a " +
      "bajar un cambio.\n\n" +
      "## 1. Respirar más lento\n\nInhala contando hasta cuatro y exhala contando hasta seis, " +
      "durante un minuto. Alargar la exhalación ayuda a que el cuerpo se calme.\n\n" +
      "## 2. Volver a los sentidos\n\nNombra en silencio cinco cosas que ves, cuatro que escuchas y " +
      "tres que puedes tocar. Te ayuda a salir del piloto automático.\n\n" +
      "## 3. Una pregunta amable\n\nPregúntate: *¿qué necesito ahora?* A veces la respuesta es agua, " +
      "una caminata corta o pedir ayuda." +
      DEMO_NOTE,
  },
  {
    slug: "acompanar-emociones-en-la-infancia",
    title: "Acompañar las emociones de niñas y niños",
    excerpt:
      "Las rabietas y los miedos son parte del desarrollo. Algunas ideas para acompañarlos con calma.",
    category: "crianza-familia",
    authorSlug: "camila-fuentealba",
    readingMinutes: 4,
    publishedDaysAgo: 18,
    contentMd:
      "Niñas y niños sienten emociones intensas, pero todavía están aprendiendo a reconocerlas y " +
      "regularlas. Los adultos cumplimos un rol clave: prestarles nuestra calma.\n\n" +
      "## Nombrar lo que sienten\n\nFrases como *“veo que estás muy enojado porque se terminó el " +
      "juego”* les ayudan a entender lo que les pasa.\n\n" +
      "## Validar no es permitirlo todo\n\nPodemos aceptar la emoción y, al mismo tiempo, poner " +
      "límites a la conducta: *“está bien enojarse, no está bien pegar”*.\n\n" +
      "## Cuidar al adulto que cuida\n\nAcompañar emociones intensas cansa. Pedir apoyo también es " +
      "parte de criar." +
      DEMO_NOTE,
  },
  {
    slug: "autoestima-y-dialogo-interno",
    title: "Autoestima: cómo nos hablamos a nosotros mismos",
    excerpt:
      "La forma en que nos hablamos influye en cómo nos sentimos. Un ejercicio para observar ese diálogo interno.",
    category: "bienestar-emocional",
    authorSlug: "antonia-valdivia",
    readingMinutes: 3,
    publishedDaysAgo: 26,
    contentMd:
      "Todas las personas tenemos una voz interna que comenta lo que hacemos. A veces es una voz " +
      "que alienta, y otras veces es muy dura.\n\n" +
      "## Un ejercicio simple\n\nDurante un día, anota las frases que te dices cuando algo sale " +
      "mal. Luego pregúntate: *¿le hablaría así a una persona que quiero?*\n\n" +
      "## Cambiar el tono, no negar lo que pasó\n\nNo se trata de decirse que todo está bien, " +
      "sino de reconocer el error con un tono más justo y amable." +
      DEMO_NOTE,
  },
  {
    slug: "conversaciones-dificiles-en-pareja",
    title: "Conversaciones difíciles en pareja",
    excerpt: "Discutir no siempre es una mala señal. Lo importante es cómo lo hacemos.",
    category: "crianza-familia",
    authorSlug: "ignacio-barrientos",
    readingMinutes: 4,
    publishedDaysAgo: 35,
    contentMd:
      "Los conflictos son parte de cualquier relación. Lo que marca la diferencia es si las " +
      "conversaciones nos acercan o nos alejan.\n\n" +
      "## Hablar desde el “yo”\n\n*“Me sentí solo cuando…”* abre más puertas que *“tú nunca…”*.\n\n" +
      "## Elegir el momento\n\nSi la conversación se calienta demasiado, está bien hacer una pausa " +
      "y acordar retomarla más tarde.\n\n" +
      "## Escuchar para entender\n\nAntes de responder, intenta resumir lo que la otra persona " +
      "quiso decir. Muchas veces el conflicto baja solo con sentirse escuchado." +
      DEMO_NOTE,
  },
  {
    slug: "estres-academico-en-adolescentes",
    title: "Estrés académico en la adolescencia",
    excerpt:
      "Pruebas, expectativas y redes sociales. Cómo reconocer cuándo el estrés escolar se vuelve demasiado.",
    category: "estres-vida-diaria",
    authorSlug: "matias-errazuriz",
    readingMinutes: 3,
    publishedDaysAgo: 44,
    contentMd:
      "La adolescencia trae muchas exigencias al mismo tiempo. Un poco de estrés antes de una " +
      "prueba es normal, pero cuando se vuelve constante puede afectar el sueño, el ánimo y las " +
      "relaciones.\n\n" +
      "## Señales para estar atentos\n\n- Dolores de cabeza o de estómago frecuentes.\n" +
      "- Irritabilidad o aislamiento.\n- Miedo intenso a equivocarse.\n\n" +
      "## Qué puede ayudar\n\nOrganizar el estudio en bloques cortos, cuidar las horas de sueño y " +
      "conversar sin juzgar. Si el malestar se mantiene, consultar a tiempo hace la diferencia." +
      DEMO_NOTE,
  },
];

export const TESTIMONIALS = [
  {
    text: "Me sentí escuchada desde la primera sesión. El cuestionario me ayudó a encontrar a la terapeuta indicada.",
    authorAlias: "C., 34 años",
  },
  {
    text: "Llevamos a nuestro hijo con miedo de que no se adaptara, y hoy espera con ganas sus sesiones.",
    authorAlias: "Familia de T., 8 años",
  },
  {
    text: "Poder atenderme online antes del trabajo fue clave para no dejar el proceso.",
    authorAlias: "R., 41 años",
  },
  {
    text: "Un espacio seguro de verdad. Agradezco la calidez de todo el equipo.",
    authorAlias: "J., 22 años",
  },
] as const;

/** Citas de ejemplo para que el panel tenga algo que mostrar (pacientes ficticios). */
export const DEMO_APPOINTMENTS = [
  {
    therapistSlug: "matias-errazuriz",
    status: "pending",
    modality: "online",
    patientName: "Paciente Demo Uno",
    patientEmail: "paciente.uno@ejemplo.demo",
    patientPhone: "+56900000001",
    forWhom: "self",
    reasonTopicSlug: "ansiedad-estres",
  },
  {
    therapistSlug: "daniela-orellana",
    status: "confirmed",
    modality: "online",
    patientName: "Paciente Demo Dos",
    patientEmail: "paciente.dos@ejemplo.demo",
    patientPhone: "+56900000002",
    forWhom: "self",
    reasonTopicSlug: null,
  },
  {
    therapistSlug: "camila-fuentealba",
    status: "pending",
    modality: "presential",
    patientName: "Apoderada Demo Tres",
    patientEmail: "apoderada.tres@ejemplo.demo",
    patientPhone: "+56900000003",
    forWhom: "child",
    reasonTopicSlug: "vida-escolar",
  },
] as const;
