import { PRIVACY_POLICY_VERSION } from "@centro-agatha/shared";
import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Container } from "../components/ui";

export default function PrivacyPage() {
  const { t } = useTranslation();
  const sections = t("privacy.sections", { returnObjects: true });
  return (
    <section className="py-14">
      <title>{t("meta.privacyTitle")}</title>
      <Container className="max-w-3xl">
        <ShieldCheck aria-hidden="true" className="h-10 w-10 text-lilac-deep" />
        <h1 className="mt-4 text-5xl">{t("privacy.title")}</h1>
        <p className="mt-2 text-sm text-plum/65">
          {t("privacy.updated", { version: PRIVACY_POLICY_VERSION })}
        </p>
        <p className="mt-6 rounded-xl bg-white/80 px-4 py-3 text-plum/80">{t("privacy.demo")}</p>
        <div className="mt-8 space-y-6 rounded-3xl bg-white p-6 shadow-soft sm:p-10">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-2xl">{section.title}</h2>
              <p className="mt-2 leading-relaxed">{section.text}</p>
            </section>
          ))}
        </div>
      </Container>
    </section>
  );
}
