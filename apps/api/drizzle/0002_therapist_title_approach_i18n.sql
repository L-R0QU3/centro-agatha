-- Título y enfoque bilingües (ES/EN), igual que la biografía.
-- Escrita a mano para conservar los datos existentes: se renombra la columna en español
-- y la versión en inglés se rellena con el texto actual antes de marcarla NOT NULL.
-- (El seed vuelve a cargar las traducciones reales.)
ALTER TABLE "therapists" RENAME COLUMN "title" TO "title_es";
--> statement-breakpoint
ALTER TABLE "therapists" ADD COLUMN "title_en" varchar(120);
--> statement-breakpoint
UPDATE "therapists" SET "title_en" = "title_es";
--> statement-breakpoint
ALTER TABLE "therapists" ALTER COLUMN "title_en" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "therapists" RENAME COLUMN "approach" TO "approach_es";
--> statement-breakpoint
ALTER TABLE "therapists" ADD COLUMN "approach_en" varchar(160);
--> statement-breakpoint
UPDATE "therapists" SET "approach_en" = "approach_es";
--> statement-breakpoint
ALTER TABLE "therapists" ALTER COLUMN "approach_en" SET NOT NULL;
