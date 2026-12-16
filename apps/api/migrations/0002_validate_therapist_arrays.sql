-- Valida que cada elemento de los arreglos JSON de un terapeuta pertenezca a su enum.
-- (SQLite no admite subconsultas dentro de un CHECK; los triggers sí.)
-- Valores definidos en packages/shared/src/domain.ts: AGE_GROUPS y MODALITIES.

CREATE TRIGGER `therapists_validate_arrays_insert`
BEFORE INSERT ON `therapists`
BEGIN
  SELECT RAISE(ABORT, 'INVALID_AGE_GROUP')
  WHERE EXISTS (
    SELECT 1 FROM json_each(NEW.`age_groups`) WHERE value NOT IN ('child', 'teen', 'adult')
  );
  SELECT RAISE(ABORT, 'INVALID_MODALITY')
  WHERE EXISTS (
    SELECT 1 FROM json_each(NEW.`modalities`) WHERE value NOT IN ('online', 'presential')
  );
END;
--> statement-breakpoint
CREATE TRIGGER `therapists_validate_arrays_update`
BEFORE UPDATE OF `age_groups`, `modalities` ON `therapists`
BEGIN
  SELECT RAISE(ABORT, 'INVALID_AGE_GROUP')
  WHERE EXISTS (
    SELECT 1 FROM json_each(NEW.`age_groups`) WHERE value NOT IN ('child', 'teen', 'adult')
  );
  SELECT RAISE(ABORT, 'INVALID_MODALITY')
  WHERE EXISTS (
    SELECT 1 FROM json_each(NEW.`modalities`) WHERE value NOT IN ('online', 'presential')
  );
END;
