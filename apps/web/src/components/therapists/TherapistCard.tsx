import type { TherapistSummary } from "@centro-agatha/shared";
import { ArrowRight, Languages, ShieldCheck, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useLanguage } from "../../lib/useLanguage";
import { DemoBadge, Tag } from "../ui";

export function TherapistAvatar({
  therapist,
  className = "h-24 w-24",
}: {
  therapist: Pick<TherapistSummary, "avatarUrl" | "fullName">;
  className?: string;
}) {
  return (
    <img
      src={therapist.avatarUrl ?? "/avatars/placeholder.svg"}
      alt=""
      width={240}
      height={240}
      loading="lazy"
      className={`shrink-0 rounded-full bg-lilac-soft object-cover ring-4 ring-white ${className}`}
    />
  );
}

/** Tarjeta de un terapeuta para listados. */
export function TherapistCard({ therapist }: { therapist: TherapistSummary }) {
  const { t } = useTranslation();
  const { lang, pick } = useLanguage();
  const topTopics = therapist.topics.slice(0, 3);

  return (
    <article className="group relative flex h-full flex-col rounded-3xl bg-white p-6 shadow-soft transition duration-300 motion-safe:hover:-translate-y-1 hover:shadow-lift">
      {therapist.isDemo && <DemoBadge className="absolute top-4 right-4" />}

      <div className="flex items-center gap-4">
        <TherapistAvatar therapist={therapist} className="h-20 w-20" />
        <div>
          <h3 className="text-xl leading-snug">Ps. {therapist.fullName}</h3>
          <p className="text-sm text-plum/75">{pick(therapist.title)}</p>
        </div>
      </div>

      <p className="mt-4 text-[15px] text-plum/90">{pick(therapist.approach)}</p>

      <ul className="mt-4 flex flex-wrap gap-2" aria-label={t("profile.attends")}>
        {therapist.ageGroups.map((group) => (
          <li key={group}>
            <Tag>{t(`ageGroups.${group}`)}</Tag>
          </li>
        ))}
        {therapist.modalities.map((modality) => (
          <li key={modality}>
            <Tag className="bg-blush">{t(`modalities.${modality}`)}</Tag>
          </li>
        ))}
      </ul>

      <ul className="mt-4 space-y-1 text-sm text-plum/80" aria-label={t("profile.topics")}>
        {topTopics.map((topic) => (
          <li key={topic.slug} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-lilac-deep" />
            {lang === "en" ? topic.nameEn : topic.nameEs}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-lilac-deep">
        {therapist.isSupervisor && (
          <span className="flex items-center gap-1">
            <ShieldCheck aria-hidden="true" className="h-4 w-4" />
            {t("therapists.supervisor")}
          </span>
        )}
        {therapist.languages.includes("en") && (
          <span className="flex items-center gap-1">
            <Languages aria-hidden="true" className="h-4 w-4" />
            {t("therapists.englishSessions")}
          </span>
        )}
        {therapist.offersCouples && (
          <span className="flex items-center gap-1">
            <Users aria-hidden="true" className="h-4 w-4" />
            {t("therapists.couples")}
          </span>
        )}
      </div>

      <Link
        to={`/terapeutas/${therapist.slug}`}
        className="mt-auto inline-flex items-center gap-2 pt-6 font-semibold text-plum after:absolute after:inset-0 after:rounded-3xl group-hover:underline"
      >
        {t("therapists.viewProfile")}
        <span className="sr-only">: {therapist.fullName}</span>
        <ArrowRight aria-hidden="true" className="h-4 w-4 transition group-hover:translate-x-1" />
      </Link>
    </article>
  );
}
