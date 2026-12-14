import { therapistFiltersSchema, type TherapistFilters as Filters } from "@centro-agatha/shared";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Info, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { TherapistCard } from "../components/therapists/TherapistCard";
import { TherapistFilters } from "../components/therapists/TherapistFilters";
import { Blob, ButtonLink, Container } from "../components/ui";
import { ErrorBlock, LoadingBlock } from "../components/ui/QueryState";
import { useTherapists, useTopics } from "../lib/queries";

/** Lee los filtros desde la URL; valores inválidos se ignoran en vez de romper la página. */
function filtersFromParams(params: URLSearchParams): Filters {
  const raw = {
    ageGroup: params.get("edad") ?? undefined,
    modality: params.get("modalidad") ?? undefined,
    topic: params.get("tema") ?? undefined,
  };
  const parsed = therapistFiltersSchema.safeParse(raw);
  return parsed.success ? parsed.data : {};
}

function filtersToParams(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.ageGroup) params.set("edad", filters.ageGroup);
  if (filters.modality) params.set("modalidad", filters.modality);
  if (filters.topic) params.set("tema", filters.topic);
  return params;
}

export default function TherapistsPage() {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const [params, setParams] = useSearchParams();
  const filters = filtersFromParams(params);

  const topics = useTopics();
  const therapists = useTherapists(filters);

  return (
    <>
      <title>{t("meta.therapistsTitle")}</title>
      <section className="relative overflow-hidden pt-14 pb-10">
        <Blob
          className="pointer-events-none absolute -top-32 -right-40 hidden w-[560px] text-lilac/50 md:block"
          variant={2}
        />
        <Container className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h1 className="text-5xl sm:text-6xl">{t("therapists.title")}</h1>
            <p className="mt-4 max-w-2xl text-lg">{t("therapists.intro")}</p>
            <p className="mt-4 flex max-w-2xl items-start gap-2 rounded-xl bg-white/70 px-4 py-3 text-sm text-plum/80">
              <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-lilac-deep" />
              {t("therapists.demoNotice")}
            </p>
          </div>
          <img
            src="/illustrations/team.webp"
            alt=""
            width={478}
            height={308}
            className="hidden w-80 md:block"
          />
        </Container>
      </section>

      <Container className="pb-20">
        <TherapistFilters
          value={filters}
          topics={topics.data ?? []}
          onChange={(next) => setParams(filtersToParams(next), { replace: true })}
        />

        <div className="mt-8" aria-live="polite" aria-busy={therapists.isFetching}>
          {therapists.isPending ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <LoadingBlock key={i} className="h-96" />
              ))}
            </div>
          ) : therapists.isError ? (
            <ErrorBlock onRetry={() => void therapists.refetch()} />
          ) : therapists.data.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-14 text-center shadow-soft">
              <SearchX aria-hidden="true" className="h-10 w-10 text-lilac-deep" />
              <h2 className="text-2xl">{t("therapists.emptyTitle")}</h2>
              <p className="max-w-lg text-plum/80">{t("therapists.emptyText")}</p>
              <ButtonLink to="/contacto?motivo=enlace-vincular" className="mt-2">
                {t("home.experience.linkCta")}
              </ButtonLink>
            </div>
          ) : (
            <>
              <p className="mb-4 font-semibold text-plum/80">
                {t("therapists.results", { count: therapists.data.length })}
              </p>
              <motion.ul layout className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {therapists.data.map((therapist) => (
                    <motion.li
                      key={therapist.slug}
                      layout={!reduce}
                      initial={reduce ? false : { opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={reduce ? undefined : { opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.25 }}
                    >
                      <TherapistCard therapist={therapist} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </motion.ul>
            </>
          )}
        </div>
      </Container>
    </>
  );
}
