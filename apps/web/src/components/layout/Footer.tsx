import { CENTER_HOURS, CENTER_INFO } from "@centro-agatha/shared";
import { Info, Mail, MapPin, MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { formatOpeningHours, mapsLink, whatsappLink } from "../../lib/format";
import { useLanguage } from "../../lib/useLanguage";
import { Container } from "../ui";
import { NAV_ITEMS } from "./nav";

export function Footer() {
  const { t } = useTranslation();
  const { lang, pick } = useLanguage();
  const hours = formatOpeningHours(CENTER_HOURS, lang);

  return (
    <footer className="bg-plum text-white">
      <Container className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-white">
              <img src="/illustrations/logo-mark.webp" alt="" className="h-10 w-auto" />
            </span>
            <span className="font-display text-2xl">Centro Agatha</span>
          </div>
          <p className="text-white/80">{pick(CENTER_INFO.tagline)}</p>
        </div>

        <div>
          <h2 className="mb-4 font-sans text-sm font-bold tracking-wide text-lilac uppercase">
            {t("footer.explore")}
          </h2>
          <ul className="space-y-2">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="text-white/85 hover:text-white hover:underline">
                  {t(item.key)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 font-sans text-sm font-bold tracking-wide text-lilac uppercase">
            {t("footer.visit")}
          </h2>
          <a
            href={mapsLink(CENTER_INFO.address)}
            target="_blank"
            rel="noreferrer"
            className="flex gap-2 text-white/85 hover:text-white"
          >
            <MapPin aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-lilac" />
            {CENTER_INFO.address}
          </a>
          <dl className="mt-4 space-y-1 text-white/85">
            {hours.map((row) => (
              <div key={row.label} className="flex justify-between gap-4">
                <dt>{row.label}</dt>
                <dd className="tabular-nums">{row.range}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div>
          <h2 className="mb-4 font-sans text-sm font-bold tracking-wide text-lilac uppercase">
            {t("footer.write")}
          </h2>
          <ul className="space-y-2 text-white/85">
            <li>
              <a href={`mailto:${CENTER_INFO.email}`} className="flex gap-2 hover:text-white">
                <Mail aria-hidden="true" className="h-5 w-5 text-lilac" />
                {CENTER_INFO.email}
              </a>
            </li>
            <li>
              <a
                href={whatsappLink(CENTER_INFO.whatsapp)}
                target="_blank"
                rel="noreferrer"
                className="flex gap-2 hover:text-white"
              >
                <MessageCircle aria-hidden="true" className="h-5 w-5 text-lilac" />
                {CENTER_INFO.whatsappDisplay}
              </a>
            </li>
          </ul>
          <p className="mt-3 text-sm text-white/60">{t("footer.demoContact")}</p>
        </div>
      </Container>

      <div className="border-t border-white/15 bg-plum-deep">
        <Container className="flex flex-col gap-2 py-5 text-sm text-white/75 md:flex-row md:items-center md:justify-between">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Info aria-hidden="true" className="h-4 w-4 shrink-0 text-lilac" />
            {t("footer.disclaimer")}
            <span aria-hidden="true" className="hidden md:inline">
              ·
            </span>
            <Link to="/privacidad" className="underline-offset-2 hover:text-white hover:underline">
              {t("footer.privacy")}
            </Link>
          </p>
          <p className="md:max-w-md md:text-right">
            {t("footer.credits")}{" "}
            <a
              href="https://www.luisroque.cl"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-white hover:underline"
            >
              RØQUE
            </a>
          </p>
        </Container>
      </div>
    </footer>
  );
}
