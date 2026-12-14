import { useTranslation } from "react-i18next";
import { Hero } from "./Hero";
import {
  CareModes,
  Community,
  Experience,
  Location,
  Proposals,
  QuoteBand,
  TeamPreview,
  Testimonials,
} from "./Sections";

export default function HomePage() {
  const { t } = useTranslation();
  return (
    <>
      <title>{t("meta.homeTitle")}</title>
      <Hero />
      <Community />
      <Proposals />
      <Experience />
      <TeamPreview />
      <CareModes />
      <Testimonials />
      <QuoteBand />
      <Location />
    </>
  );
}
