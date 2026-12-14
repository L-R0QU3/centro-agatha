import type { OpeningHours } from "@centro-agatha/shared";
import type { Language } from "../i18n";

const locale = (lang: Language) => (lang === "en" ? "en-US" : "es-CL");

/** Nombre del día de la semana (0 = domingo). */
export function weekdayName(weekday: number, lang: Language, style: "long" | "short" = "long") {
  // 7 de enero de 2024 fue domingo: se usa como referencia fija
  const date = new Date(Date.UTC(2024, 0, 7 + weekday, 12));
  const name = new Intl.DateTimeFormat(locale(lang), { weekday: style, timeZone: "UTC" }).format(
    date,
  );
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export interface HoursRow {
  label: string;
  range: string;
}

/**
 * Agrupa días consecutivos con el mismo horario:
 * [{ "Lunes a viernes", "08:00–20:00" }, { "Sábado", "11:00–15:00" }]
 */
export function formatOpeningHours(hours: readonly OpeningHours[], lang: Language): HoursRow[] {
  const sorted = [...hours].sort((a, b) => a.weekday - b.weekday);
  const groups: { from: number; to: number; opens: string; closes: string }[] = [];

  for (const h of sorted) {
    const last = groups.at(-1);
    if (last && last.to === h.weekday - 1 && last.opens === h.opens && last.closes === h.closes) {
      last.to = h.weekday;
    } else {
      groups.push({ from: h.weekday, to: h.weekday, opens: h.opens, closes: h.closes });
    }
  }

  const joiner = lang === "en" ? " to " : " a ";
  return groups.map((g) => ({
    label:
      g.from === g.to
        ? weekdayName(g.from, lang)
        : // En español los días van en minúscula dentro de la frase; en inglés, con mayúscula
          `${weekdayName(g.from, lang)}${joiner}${
            lang === "es" ? weekdayName(g.to, lang).toLowerCase() : weekdayName(g.to, lang)
          }`,
    range: `${g.opens}–${g.closes}`,
  }));
}

/** Link de WhatsApp a partir de un número en formato +569… */
export function whatsappLink(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}`;
}

/** Búsqueda de una dirección en Google Maps (sin API key ni iframes de terceros). */
export function mapsLink(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
