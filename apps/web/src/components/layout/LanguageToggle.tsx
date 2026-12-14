import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES } from "../../i18n";
import { useLanguage } from "../../lib/useLanguage";

/** Selector ES / EN. */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  const { lang, setLanguage } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t("a11y.changeLanguage")}
      className={`inline-flex rounded-full bg-lilac-soft p-1 text-sm font-semibold ${className}`}
    >
      {SUPPORTED_LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLanguage(code)}
          className={`rounded-full px-3 py-1 uppercase transition ${
            lang === code ? "bg-plum text-white shadow-sm" : "text-plum hover:bg-white/70"
          }`}
        >
          {code}
        </button>
      ))}
    </div>
  );
}
