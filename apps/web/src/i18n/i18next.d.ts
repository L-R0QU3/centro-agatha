import "i18next";
import type { es } from "./es";

// Claves de traducción tipadas: t("home.hero.title") se autocompleta y valida en compilación.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof es };
    returnObjects: true;
  }
}
