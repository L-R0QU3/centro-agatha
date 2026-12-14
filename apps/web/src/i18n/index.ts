import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import { en } from "./en";
import { es } from "./es";

export const SUPPORTED_LANGUAGES = ["es", "en"] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const resources = {
  es: { translation: es },
  en: { translation: en },
} as const;

/**
 * Inicializa i18next. El idioma se detecta desde localStorage y luego desde el navegador;
 * por defecto español. En tests se fuerza un idioma con `lng`.
 */
export function initI18n(lng?: Language) {
  if (!i18n.isInitialized) {
    i18n
      .use(LanguageDetector)
      .use(initReactI18next)
      .init({
        resources,
        lng,
        fallbackLng: "es",
        supportedLngs: [...SUPPORTED_LANGUAGES],
        nonExplicitSupportedLngs: true,
        load: "languageOnly",
        interpolation: { escapeValue: false },
        returnObjects: true,
        detection: {
          order: ["localStorage", "navigator"],
          caches: ["localStorage"],
          lookupLocalStorage: "centro-agatha-lang",
        },
      });

    const syncHtmlLang = (language: string) => {
      document.documentElement.lang = language.startsWith("en") ? "en" : "es";
    };
    syncHtmlLang(i18n.resolvedLanguage ?? "es");
    i18n.on("languageChanged", syncHtmlLang);
  } else if (lng && i18n.language !== lng) {
    void i18n.changeLanguage(lng);
  }
  return i18n;
}

/** Idioma actual normalizado a "es" | "en". */
export function currentLanguage(language: string | undefined): Language {
  return language?.startsWith("en") ? "en" : "es";
}

export default i18n;
