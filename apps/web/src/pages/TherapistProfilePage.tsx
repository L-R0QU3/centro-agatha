import { ArrowLeft, CalendarHeart, Languages, ShieldCheck, UserX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { TherapistAvatar } from "../components/therapists/TherapistCard";
import { Blob, ButtonLink, Container, DemoBadge, Tag } from "../components/ui";
import { ErrorBlock, LoadingBlock } from "../components/ui/QueryState";
import { ApiRequestError } from "../lib/api";
import { weekdayName } from "../lib/format";
import { useTherapist } from "../lib/queries";
import { useLanguage } from "../lib/useLanguage";

export default function TherapistProfilePage() {
  const { slug = "" } = useParams();
  const { t } = useTranslation();
  const { lang, pick } = useLanguage();
  const { data: therapist, isPending, isError, error, refetch } = useTherapist(slug);

  const back = (
    <Link
      to="/terapeutas"
      className="inline-flex items-center gap-2 font-semibold text-plum/80 hover:text-plum"
    >
      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
      {t("profile.back")}
    </Link>
  );

  if (isPending) {
    return (
      <Container className="py-14">
        {back}
        <LoadingBlock className="mt-8 h-96" />
      </Container>
    );
  }

  if (isError) {
    const notFound = error instanceof ApiRequestError && error.status === 404;
    return (
      <Container className="py-14">
        {back}
        <div className="mt-8">
          {notFound ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-14 text-center shadow-soft">
              <title>{t("meta.notFoundTitle")}</title>
              <UserX aria-hidden="true" className="h-10 w-10 text-lilac-deep" />
              <h1 className="text-3xl">{t("profile.notFoundTitle")}</h1>
              <p className="max-w-md text-plum/80">{t("profile.notFoundText")}</p>
            </div>
          ) : (
            <ErrorBlock onRetry={() => void refetch()} />
          )}
        </div>
      </Container>
    );
  }

  const name = `Ps. ${therapist.fullName}`;
  const firstName = therapist.fullName.split(" ")[0] ?? therapist.fullName;

  return (
    <>
      <title>{`${name} · Centro Agatha`}</title>
      <section className="relative overflow-hidden pt-10 pb-16">
        <Blob
          className="pointer-events-none absolute -top-24 -left-40 w-[520px] text-lilac/50"
          variant={0}
        />
        <Container className="relative">
          {back}
          <div className="mt-8 grid gap-10 lg:grid-cols-[320px_1fr]">
            {/* Columna izquierda: identidad y datos rápidos */}
            <aside className="h-fit rounded-3xl bg-white p-7 text-center shadow-soft lg:sticky lg:top-24">
              <TherapistAvatar therapist={therapist} className="mx-auto h-40 w-40" />
              {therapist.isDemo && <DemoBadge className="mt-4" />}
              <h1 className="mt-3 text-3xl leading-tight">{name}</h1>
              <p className="mt-1 text-plum/75">{pick(therapist.title)}</p>
              <p className="mt-2 text-sm text-plum/70">
                {t("common.yearsExperience", { count: therapist.yearsExperience })}
              </p>
              {therapist.isSupervisor && (
                <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-lilac-deep">
                  <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                  {t("therapists.supervisor")}
                </p>
              )}
              <ButtonLink to={`/agenda?terapeuta=${therapist.slug}`} className="mt-6 w-full">
                <CalendarHeart aria-hidden="true" className="h-5 w-5" />
                {t("profile.book", { name: firstName })}
              </ButtonLink>
            </aside>

            {/* Columna derecha: detalle */}
            <div className="space-y-6">
              <section className="rounded-3xl bg-white p-7 shadow-soft sm:p-8">
                <h2 className="text-2xl">{t("profile.about")}</h2>
                <p className="mt-4 text-lg leading-relaxed">{pick(therapist.bio)}</p>
                <dl className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm font-bold text-plum/70">{t("profile.approach")}</dt>
                    <dd className="mt-1">{pick(therapist.approach)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-bold text-plum/70">{t("profile.languages")}</dt>
                    <dd className="mt-1 flex items-center gap-2">
                      <Languages aria-hidden="true" className="h-4 w-4 text-lilac-deep" />
                      {therapist.languages
                        .map((code) =>
                          code === "en" || code === "es" ? t(`languages.${code}`) : code,
                        )
                        .join(" · ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-bold text-plum/70">{t("profile.attends")}</dt>
                    <dd className="mt-2 flex flex-wrap gap-2">
                      {therapist.ageGroups.map((g) => (
                        <Tag key={g}>{t(`ageGroups.${g}`)}</Tag>
                      ))}
                      {therapist.offersCouples && <Tag>{t("therapists.couples")}</Tag>}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-bold text-plum/70">{t("profile.modality")}</dt>
                    <dd className="mt-2 flex flex-wrap gap-2">
                      {therapist.modalities.map((m) => (
                        <Tag key={m} className="bg-blush">
                          {t(`modalities.${m}`)}
                        </Tag>
                      ))}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-3xl bg-white p-7 shadow-soft sm:p-8">
                <h2 className="text-2xl">{t("profile.topics")}</h2>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {therapist.topics.map((topic) => (
                    <li key={topic.slug}>
                      <Tag className={topic.weight === 3 ? "bg-plum text-white" : ""}>
                        {lang === "en" ? topic.nameEn : topic.nameEs}
                      </Tag>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-3xl bg-white p-7 shadow-soft sm:p-8">
                <h2 className="text-2xl">{t("profile.schedule")}</h2>
                <ul className="mt-4 divide-y divide-lilac/30">
                  {therapist.weeklyAvailability.map((slot) => (
                    <li
                      key={`${slot.weekday}-${slot.start}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <span className="font-semibold">{weekdayName(slot.weekday, lang)}</span>
                      <span className="flex items-center gap-3">
                        <span className="tabular-nums">
                          {slot.start}–{slot.end}
                        </span>
                        {slot.modality && (
                          <Tag className="bg-blush text-xs">{t(`modalities.${slot.modality}`)}</Tag>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm text-plum/70">{t("profile.scheduleNote")}</p>
              </section>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
