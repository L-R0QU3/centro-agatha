/** Contratos de la reserva de horas y de la respuesta del Match. */
import { z } from "zod";
import { phoneSchema, therapistSummarySchema } from "./api";
import { FOR_WHOM, MODALITIES } from "./domain";
import { matchReasonSchema } from "./match";

// ---------------------------------------------------------------------------
// Reserva
// ---------------------------------------------------------------------------

/** Datos mínimos para solicitar una hora. Nada de diagnósticos ni historia clínica. */
export const appointmentInputSchema = z.object({
  therapistSlug: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(80),
  startsAt: z.iso.datetime({ message: "Elige un horario" }),
  modality: z.enum(MODALITIES),
  patientName: z.string().trim().min(2, "Ingresa tu nombre").max(120),
  patientEmail: z.email("Correo inválido").trim().toLowerCase().max(254),
  patientPhone: phoneSchema,
  forWhom: z.enum(FOR_WHOM).default("self"),
  /** Motivo general opcional (slug de un tema). Nunca texto libre clínico. */
  reasonTopic: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(60)
    .optional(),
  consent: z.literal(true, { error: "Debes aceptar el aviso de privacidad" }),
  /** Campo trampa anti-bots */
  website: z.string().max(200).optional(),
});
export type AppointmentInput = z.input<typeof appointmentInputSchema>;
export type AppointmentData = z.output<typeof appointmentInputSchema>;

export const appointmentResponseSchema = z.object({
  /** Código corto para referencia (no expone datos personales) */
  reference: z.string(),
  status: z.literal("pending"),
  therapist: z.object({ slug: z.string(), fullName: z.string() }),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  modality: z.enum(MODALITIES),
});
export type AppointmentResponse = z.infer<typeof appointmentResponseSchema>;

// ---------------------------------------------------------------------------
// Match
// ---------------------------------------------------------------------------

export const matchResponseSchema = z.object({
  relaxed: z.boolean(),
  results: z.array(
    z.object({
      score: z.number().int().min(0).max(100),
      reasons: z.array(matchReasonSchema),
      therapist: therapistSummarySchema,
    }),
  ),
});
export type MatchResponse = z.infer<typeof matchResponseSchema>;
