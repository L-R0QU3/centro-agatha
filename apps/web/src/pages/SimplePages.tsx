import { useTranslation } from "react-i18next";
import { ButtonLink, Container } from "../components/ui";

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
