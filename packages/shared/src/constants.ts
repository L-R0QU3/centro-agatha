/** Zona horaria del centro: toda la agenda se calcula en esta zona. */
export const CENTER_TIMEZONE = "America/Santiago";

/** Paleta de la propuesta original (2024). */
export const BRAND_COLORS = {
  background: "#ffe9fb",
  surface: "#ffffff",
  accent: "#ba9dc5",
  ink: "#431b59",
} as const;

/** Aviso obligatorio: este sitio es un proyecto de portafolio. */
export const PORTFOLIO_DISCLAIMER = {
  es: "Proyecto de portafolio — no es el sitio oficial del centro",
  en: "Portfolio project — not the center's official website",
} as const;

/**
 * Datos de contacto. Correo y WhatsApp son FICTICIOS a propósito: el sitio no es oficial
 * y nadie debe escribirle al centro real creyendo que lo es.
 */
export const CENTER_INFO = {
  name: "Centro Agatha",
  tagline: {
    es: "Acompañar tu salud mental desde la armonía",
    en: "Supporting your mental health through harmony",
  },
  address: "San Pío X 2390, Oficina 306, Providencia",
  email: "contacto@centroagatha.demo",
  whatsapp: "+56900000000",
  whatsappDisplay: "+56 9 0000 0000",
} as const;

/** Día de la semana: 0 = domingo … 6 = sábado (igual que Date#getDay y EXTRACT(DOW)). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface OpeningHours {
  weekday: Weekday;
  /** "HH:MM" en hora de Santiago */
  opens: string;
  closes: string;
}

/** Horario del centro: lunes a viernes 08:00–20:00, sábado 11:00–15:00. */
export const CENTER_HOURS: readonly OpeningHours[] = [
  { weekday: 1, opens: "08:00", closes: "20:00" },
  { weekday: 2, opens: "08:00", closes: "20:00" },
  { weekday: 3, opens: "08:00", closes: "20:00" },
  { weekday: 4, opens: "08:00", closes: "20:00" },
  { weekday: 5, opens: "08:00", closes: "20:00" },
  { weekday: 6, opens: "11:00", closes: "15:00" },
];

/** Versión vigente del aviso de privacidad; se guarda junto a cada consentimiento. */
export const PRIVACY_POLICY_VERSION = "2026-12";
