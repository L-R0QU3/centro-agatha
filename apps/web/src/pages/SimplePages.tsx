import { Compass, Hammer } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Blob, ButtonLink, Container } from "../components/ui";

type Phase = "match" | "agenda" | "blog" | "contact";

/** Página temporal para secciones que llegan en fases posteriores. */
export function ComingSoonPage({ phase, titleKey }: { phase: Phase; titleKey: string }) {
  const { t } = useTranslation();
  const title = t(titleKey as "nav.match");
  return (
    <section className="relative overflow-hidden py-24">
      <title>{`${title} · Centro Agatha`}</title>
      <Blob
        className="pointer-events-none absolute -top-20 -right-40 w-[520px] text-lilac/50"
        variant={1}
      />
      <Container className="relative max-w-2xl text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white shadow-soft">
          <Hammer aria-hidden="true" className="h-8 w-8 text-lilac-deep" />
        </span>
        <h1 className="mt-6 text-5xl">{title}</h1>
        <p className="mt-2 font-semibold text-lilac-deep">{t("comingSoon.title")}</p>
        <p className="mt-4 text-lg">{t("comingSoon.text")}</p>
        <p className="mt-2 text-plum/75">{t(`comingSoon.phases.${phase}`)}</p>
        <ButtonLink to="/terapeutas" className="mt-8">
          <Compass aria-hidden="true" className="h-5 w-5" />
          {t("home.team.cta")}
        </ButtonLink>
      </Container>
    </section>
  );
}

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <section className="py-24">
      <title>{t("meta.notFoundTitle")}</title>
      <Container className="max-w-xl text-center">
        <p className="font-display text-7xl text-lilac-deep">404</p>
        <h1 className="mt-4 text-4xl">{t("notFound.title")}</h1>
        <p className="mt-4 text-lg">{t("notFound.text")}</p>
        <ButtonLink to="/" className="mt-8">
          {t("common.backHome")}
        </ButtonLink>
      </Container>
    </section>
  );
}
