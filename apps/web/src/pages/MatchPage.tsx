import {
  AGE_GROUPS,
  type AgeGroup,
  FOR_WHOM,
  type ForWhom,
  type MatchInput,
  type MatchReason,
  type MatchResponse,
  MODALITIES,
  TIME_PREFERENCES,
} from "@centro-agatha/shared";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarHeart,
  Lock,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { TherapistAvatar } from "../components/therapists/TherapistCard";
import { Blob, Button, ButtonLink, Container, DemoBadge, Tag } from "../components/ui";
import { ErrorBlock, LoadingBlock } from "../components/ui/QueryState";
import { api } from "../lib/api";
import { useTopics } from "../lib/queries";
import { useLanguage } from "../lib/useLanguage";

type Answers = {
  forWhom?: ForWhom;
  ageGroup?: AgeGroup;
  topics: string[];
  modality: MatchInput["modality"];
  gender: NonNullable<MatchInput["gender"]>;
  englishSessions: boolean;
  time: NonNullable<MatchInput["time"]>;
};

const INITIAL: Answers = {
  topics: [],
  modality: undefined,
  gender: "any",
  englishSessions: false,
  time: "any",
};

const TOTAL_STEPS = 5;

// ---------------------------------------------------------------------------
// Controles de opción (radios y checkboxes con apariencia de tarjeta)
// ---------------------------------------------------------------------------

function OptionCard({
  type,
  name,
  checked,
  onChange,
  disabled,
  children,
  hint,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label
      className={`relative flex cursor-pointer items-center gap-3 rounded-2xl px-5 py-4 ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-plum ${
        checked
          ? "bg-plum text-white ring-plum"
          : "bg-white text-plum ring-lilac/70 hover:ring-plum"
      } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`grid h-5 w-5 shrink-0 place-items-center border-2 ${
          type === "radio" ? "rounded-full" : "rounded-md"
        } ${checked ? "border-white" : "border-lilac-deep"}`}
      >
        {checked && (
          <span
            className={`h-2.5 w-2.5 bg-white ${type === "radio" ? "rounded-full" : "rounded-sm"}`}
          />
        )}
      </span>
      <span>
        <span className="block font-semibold">{children}</span>
        {hint && (
          <span className={`block text-sm ${checked ? "text-white/80" : "text-plum/65"}`}>
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}

function Question({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset>
      <legend className="font-display text-2xl leading-snug sm:text-3xl">{title}</legend>
      {hint && <p className="mt-2 text-plum/70">{hint}</p>}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

// ---------------------------------------------------------------------------
// Página
// ---------------------------------------------------------------------------

export default function MatchPage() {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>(INITIAL);
  const match = useMutation({ mutationFn: api.match });
  const topics = useTopics();
  const { lang } = useLanguage();

  const set = <K extends keyof Answers>(key: K, value: Answers[K]) =>
    setAnswers((prev) => ({ ...prev, [key]: value }));

  // Pareja → adultos; hijo/a → niños o adolescentes
  const ageOptions: readonly AgeGroup[] =
    answers.forWhom === "child"
      ? ["child", "teen"]
      : answers.forWhom === "couple"
        ? ["adult"]
        : AGE_GROUPS;

  const chooseForWhom = (value: ForWhom) =>
    setAnswers((prev) => ({
      ...prev,
      forWhom: value,
      ageGroup:
        value === "couple"
          ? "adult"
          : value === "child" && prev.ageGroup === "adult"
            ? undefined
            : prev.ageGroup,
    }));

  const toggleTopic = (slug: string) =>
    set(
      "topics",
      answers.topics.includes(slug)
        ? answers.topics.filter((s) => s !== slug)
        : [...answers.topics, slug].slice(0, 2),
    );

  const canContinue = [
    Boolean(answers.forWhom),
    Boolean(answers.ageGroup),
    true,
    Boolean(answers.modality),
    true,
  ][step];

  const submit = () => {
    if (!answers.forWhom || !answers.ageGroup) return;
    match.mutate({
      forWhom: answers.forWhom,
      ageGroup: answers.ageGroup,
      topics: answers.topics,
      modality: answers.modality ?? "any",
      gender: answers.gender,
      englishSessions: answers.englishSessions,
      time: answers.time,
    });
  };

  const restart = () => {
    setAnswers(INITIAL);
    setStep(0);
    match.reset();
  };

  const showResults = match.isSuccess || match.isPending || match.isError;

  return (
    <>
      <title>{t("meta.matchTitle")}</title>
      <section className="relative overflow-clip py-14">
        <Blob
          className="pointer-events-none absolute -top-32 -right-40 hidden w-[520px] text-lilac/50 md:block"
          variant={0}
        />
        <Container className="relative max-w-3xl">
          <h1 className="text-5xl sm:text-6xl">{t("match.title")}</h1>
          <p className="mt-4 text-lg">{t("match.intro")}</p>
          <p className="mt-3 flex items-center gap-2 text-sm text-plum/70">
            <Lock aria-hidden="true" className="h-4 w-4 text-lilac-deep" />
            {t("match.privacy")}
          </p>

          {!showResults ? (
            <div className="mt-10 rounded-3xl bg-white/80 p-6 shadow-soft ring-1 ring-white sm:p-8">
              {/* Progreso */}
              <div className="mb-8">
                <p className="mb-2 text-sm font-semibold text-plum/70">
                  {t("match.step", { current: step + 1, total: TOTAL_STEPS })}
                </p>
                <div
                  role="progressbar"
                  aria-valuemin={1}
                  aria-valuemax={TOTAL_STEPS}
                  aria-valuenow={step + 1}
                  aria-label={t("match.step", { current: step + 1, total: TOTAL_STEPS })}
                  className="h-2 overflow-hidden rounded-full bg-lilac-soft"
                >
                  <motion.div
                    className="h-full rounded-full bg-plum"
                    animate={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
                    transition={{ duration: reduce ? 0 : 0.35 }}
                  />
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={reduce ? false : { opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduce ? undefined : { opacity: 0, x: -24 }}
                  transition={{ duration: 0.25 }}
                >
                  {step === 0 && (
                    <Question title={t("match.questions.forWhom")}>
                      {FOR_WHOM.map((value) => (
                        <OptionCard
                          key={value}
                          type="radio"
                          name="forWhom"
                          checked={answers.forWhom === value}
                          onChange={() => chooseForWhom(value)}
                        >
                          {t(`match.forWhom.${value}`)}
                        </OptionCard>
                      ))}
                    </Question>
                  )}

                  {step === 1 && (
                    <Question title={t("match.questions.ageGroup")}>
                      {ageOptions.map((value) => (
                        <OptionCard
                          key={value}
                          type="radio"
                          name="ageGroup"
                          checked={answers.ageGroup === value}
                          onChange={() => set("ageGroup", value)}
                          hint={t(`match.ageGroupHint.${value}`)}
                        >
                          {t(`ageGroups.${value}`)}
                        </OptionCard>
                      ))}
                    </Question>
                  )}

                  {step === 2 &&
                    (topics.isPending ? (
                      <LoadingBlock className="h-64" />
                    ) : topics.isError ? (
                      <ErrorBlock onRetry={() => void topics.refetch()} />
                    ) : (
                      <Question
                        title={t("match.questions.topics")}
                        hint={t("match.questions.topicsHint")}
                      >
                        {topics.data.map((topic) => (
                          <OptionCard
                            key={topic.slug}
                            type="checkbox"
                            name="topics"
                            checked={answers.topics.includes(topic.slug)}
                            disabled={
                              answers.topics.length >= 2 && !answers.topics.includes(topic.slug)
                            }
                            onChange={() => toggleTopic(topic.slug)}
                          >
                            {lang === "en" ? topic.nameEn : topic.nameEs}
                          </OptionCard>
                        ))}
                        <OptionCard
                          type="checkbox"
                          name="topics-none"
                          checked={answers.topics.length === 0}
                          onChange={() => set("topics", [])}
                        >
                          {t("match.notSure")}
                        </OptionCard>
                      </Question>
                    ))}

                  {step === 3 && (
                    <Question title={t("match.questions.modality")}>
                      {[...MODALITIES, "any" as const].map((value) => (
                        <OptionCard
                          key={value}
                          type="radio"
                          name="modality"
                          checked={answers.modality === value}
                          onChange={() => set("modality", value)}
                        >
                          {t(`match.modality.${value}`)}
                        </OptionCard>
                      ))}
                    </Question>
                  )}

                  {step === 4 && (
                    <div className="space-y-8">
                      <Question title={t("match.questions.preferences")}>
                        {(["female", "male", "any"] as const).map((value) => (
                          <OptionCard
                            key={value}
                            type="radio"
                            name="gender"
                            checked={answers.gender === value}
                            onChange={() => set("gender", value)}
                            hint={t("match.gender.label")}
                          >
                            {t(`match.gender.${value}`)}
                          </OptionCard>
                        ))}
                      </Question>
                      <fieldset>
                        <legend className="mb-3 font-semibold">{t("match.time.label")}</legend>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {[...TIME_PREFERENCES, "any" as const].map((value) => (
                            <OptionCard
                              key={value}
                              type="radio"
                              name="time"
                              checked={answers.time === value}
                              onChange={() => set("time", value)}
                            >
                              {t(`match.time.${value}`)}
                            </OptionCard>
                          ))}
                        </div>
                      </fieldset>
                      <OptionCard
                        type="checkbox"
                        name="english"
                        checked={answers.englishSessions}
                        onChange={() => set("englishSessions", !answers.englishSessions)}
                      >
                        {t("match.english")}
                      </OptionCard>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="mt-8 flex items-center justify-between gap-3">
                <Button
                  variant="ghost"
                  onClick={() => setStep((s) => s - 1)}
                  disabled={step === 0}
                  className={step === 0 ? "invisible" : ""}
                >
                  <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                  {t("match.back")}
                </Button>
                {step < TOTAL_STEPS - 1 ? (
                  <Button onClick={() => setStep((s) => s + 1)} disabled={!canContinue}>
                    {t("match.next")}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button onClick={submit}>
                    <Sparkles aria-hidden="true" className="h-4 w-4" />
                    {t("match.seeResults")}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-10">
              {match.isPending && <LoadingBlock className="h-96" />}
              {match.isError && <ErrorBlock onRetry={submit} />}
              {match.isSuccess && <MatchResults data={match.data} modality={answers.modality} />}
              <div className="mt-8 text-center">
                <Button variant="secondary" onClick={restart}>
                  <RotateCcw aria-hidden="true" className="h-4 w-4" />
                  {t("match.restart")}
                </Button>
              </div>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------
// Resultados
// ---------------------------------------------------------------------------

function ScoreRing({ score }: { score: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-lilac-soft)" strokeWidth="7" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke="var(--color-plum)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - score / 100)}
        transform="rotate(-90 32 32)"
      />
      <text
        x="32"
        y="37"
        textAnchor="middle"
        fontSize="15"
        fontWeight="700"
        fill="var(--color-plum)"
      >
        {score}
      </text>
    </svg>
  );
}

function useReasonLabel() {
  const { t } = useTranslation();
  const topics = useTopics();
  const { lang } = useLanguage();
  return (reason: MatchReason): string => {
    switch (reason.type) {
      case "ageGroup":
        return t(`ageGroups.${reason.value}`);
      case "modality":
        return t(`modalities.${reason.value}`);
      case "topic": {
        const topic = topics.data?.find((tp) => tp.slug === reason.value);
        return topic ? (lang === "en" ? topic.nameEn : topic.nameEs) : reason.value;
      }
      case "time":
        return t(`match.reasons.time.${reason.value}`);
      case "couples":
        return t("match.reasons.couples");
      case "gender":
        return t("match.reasons.gender");
      case "english":
        return t("match.reasons.english");
    }
  };
}

function MatchResults({ data, modality }: { data: MatchResponse; modality: Answers["modality"] }) {
  const { t } = useTranslation();
  const { pick } = useLanguage();
  const reasonLabel = useReasonLabel();

  if (data.results.length === 0) {
    return (
      <div className="rounded-3xl bg-white px-6 py-14 text-center shadow-soft">
        <h2 className="text-3xl">{t("match.noResultsTitle")}</h2>
        <p className="mx-auto mt-3 max-w-lg text-plum/80">{t("match.noResultsText")}</p>
        <ButtonLink to="/contacto?motivo=enlace-vincular" className="mt-6">
          {t("home.experience.linkCta")}
        </ButtonLink>
      </div>
    );
  }

  return (
    <section aria-labelledby="results-title">
      <h2 id="results-title" className="text-3xl sm:text-4xl">
        {t("match.resultsTitle")}
      </h2>
      <p className="mt-2 text-plum/80">{t("match.resultsIntro")}</p>
      {data.relaxed && (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-amber-900">{t("match.relaxed")}</p>
      )}

      <ol className="mt-8 space-y-5">
        {data.results.map(({ therapist, score, reasons }, i) => {
          const bookModality =
            modality && modality !== "any" && therapist.modalities.includes(modality)
              ? `&modalidad=${modality}`
              : "";
          return (
            <motion.li
              key={therapist.slug}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className={`relative rounded-3xl bg-white p-6 shadow-soft ${i === 0 ? "ring-2 ring-plum" : ""}`}
            >
              {i === 0 && (
                <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-plum px-3 py-1 text-xs font-bold text-white">
                  <Trophy aria-hidden="true" className="h-3.5 w-3.5" />
                  {t("match.best")}
                </span>
              )}
              <div className="flex flex-wrap items-center gap-4">
                <TherapistAvatar therapist={therapist} className="h-16 w-16" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl">Ps. {therapist.fullName}</h3>
                  <p className="text-sm text-plum/75">{pick(therapist.title)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {therapist.isDemo && <DemoBadge />}
                  <ScoreRing score={score} />
                  <span className="sr-only">{t("match.affinity", { score })}</span>
                </div>
              </div>

              {reasons.length > 0 && (
                <div className="mt-4">
                  <p className="text-sm font-bold text-plum/70">{t("match.matchesOn")}</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {reasons.map((reason) => (
                      <li key={`${reason.type}-${"value" in reason ? reason.value : ""}`}>
                        <Tag>{reasonLabel(reason)}</Tag>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-3">
                <ButtonLink to={`/agenda?terapeuta=${therapist.slug}${bookModality}`}>
                  <CalendarHeart aria-hidden="true" className="h-4 w-4" />
                  {t("match.book")}
                </ButtonLink>
                <Link
                  to={`/terapeutas/${therapist.slug}`}
                  className="inline-flex items-center gap-1 px-2 py-3 font-semibold hover:underline"
                >
                  {t("therapists.viewProfile")}
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
