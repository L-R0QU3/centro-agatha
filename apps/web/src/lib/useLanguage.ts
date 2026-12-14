import { useTranslation } from "react-i18next";
import { currentLanguage, type Language } from "../i18n";

/** Idioma actual ("es" | "en") y una función para elegir el texto de un objeto bilingüe. */
export function useLanguage() {
  const { i18n } = useTranslation();
  const lang: Language = currentLanguage(i18n.resolvedLanguage ?? i18n.language);
  const pick = (value: { es: string; en: string }) => value[lang];
  const setLanguage = (next: Language) => void i18n.changeLanguage(next);
  return { lang, pick, setLanguage };
}
