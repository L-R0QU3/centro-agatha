-- Evita que un terapeuta tenga dos citas activas que se SOLAPEN en el tiempo,
-- aunque empiecen a horas distintas (p. ej. 10:00–10:50 y 10:30–11:20).
-- El índice único appointments_no_double_booking_uq cubre el caso de inicio idéntico;
-- esta restricción de exclusión cubre cualquier solapamiento.
-- btree_gist permite combinar igualdad (therapist_id) con rangos (tstzrange) en un índice GiST.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_no_overlap_excl"
  EXCLUDE USING gist (
    "therapist_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  )
  WHERE ("status" IN ('pending', 'confirmed'));
