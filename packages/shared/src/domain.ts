/**
 * Valores de dominio compartidos por la BD (enums de PostgreSQL), la API y la web.
 * Cambiar uno de estos arreglos requiere generar una migración nueva.
 */

export const AGE_GROUPS = ["child", "teen", "adult"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const MODALITIES = ["online", "presential"] as const;
export type Modality = (typeof MODALITIES)[number];

export const THERAPIST_GENDERS = ["female", "male", "non_binary"] as const;
export type TherapistGender = (typeof THERAPIST_GENDERS)[number];

export const APPOINTMENT_STATUSES = ["pending", "confirmed", "cancelled", "completed"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Estados que ocupan un bloque de agenda (bloquean dobles reservas). */
export const ACTIVE_APPOINTMENT_STATUSES = [
  "pending",
  "confirmed",
] as const satisfies readonly AppointmentStatus[];

/** Para quién es la consulta (cuestionario de match y reserva). */
export const FOR_WHOM = ["self", "child", "couple", "other"] as const;
export type ForWhom = (typeof FOR_WHOM)[number];

export const POST_STATUSES = ["draft", "published"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

/** Rangos etarios que se muestran al público. */
export const AGE_GROUP_LABELS: Record<AgeGroup, { es: string; en: string; range: string }> = {
  child: { es: "Niños", en: "Children", range: "3–12" },
  teen: { es: "Adolescentes", en: "Teens", range: "13–17" },
  adult: { es: "Adultos", en: "Adults", range: "18+" },
};

export const MODALITY_LABELS: Record<Modality, { es: string; en: string }> = {
  online: { es: "Online", en: "Online" },
  presential: { es: "Presencial", en: "In person" },
};
