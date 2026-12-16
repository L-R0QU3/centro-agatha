-- Evita que un terapeuta tenga dos citas activas (pending/confirmed) que se SOLAPEN en el tiempo,
-- aunque empiecen a horas distintas (p. ej. 10:00–10:50 y 10:30–11:20).
-- SQLite (D1) no tiene restricciones de exclusión como PostgreSQL: se usan triggers que
-- abortan la sentencia. Dos rangos [a, b) y [c, d) se solapan si a < d y c < b.
-- El índice único appointments_no_double_booking_uq cubre además el inicio idéntico.

CREATE TRIGGER `appointments_no_overlap_insert`
BEFORE INSERT ON `appointments`
WHEN NEW.`status` IN ('pending', 'confirmed')
BEGIN
  SELECT RAISE(ABORT, 'APPOINTMENT_OVERLAP')
  WHERE EXISTS (
    SELECT 1 FROM `appointments` AS a
    WHERE a.`therapist_id` = NEW.`therapist_id`
      AND a.`status` IN ('pending', 'confirmed')
      AND a.`starts_at` < NEW.`ends_at`
      AND NEW.`starts_at` < a.`ends_at`
  );
END;
--> statement-breakpoint
CREATE TRIGGER `appointments_no_overlap_update`
BEFORE UPDATE OF `therapist_id`, `starts_at`, `ends_at`, `status` ON `appointments`
WHEN NEW.`status` IN ('pending', 'confirmed')
BEGIN
  SELECT RAISE(ABORT, 'APPOINTMENT_OVERLAP')
  WHERE EXISTS (
    SELECT 1 FROM `appointments` AS a
    WHERE a.`id` <> NEW.`id`
      AND a.`therapist_id` = NEW.`therapist_id`
      AND a.`status` IN ('pending', 'confirmed')
      AND a.`starts_at` < NEW.`ends_at`
      AND NEW.`starts_at` < a.`ends_at`
  );
END;
