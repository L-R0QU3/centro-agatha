import {
  appointmentInputSchema,
  type AppointmentResponse,
  FOR_WHOM,
  type ForWhom,
  type Modality,
  MODALITIES,
  type Slot,
} from "@centro-agatha/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  CalendarCheck2,
  CalendarHeart,
  CalendarX2,
  CheckCircle2,
  Compass,
  Info,
} from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import {
  ConsentCheckbox,
  Field,
  FormAlert,
  Honeypot,
  Select,
  TextInput,
} from "../components/forms";
import { collectFieldErrors, type FieldErrors, submitErrorMessage } from "../lib/form-errors";
import { TherapistAvatar } from "../components/therapists/TherapistCard";
import { Blob, Button, ButtonLink, Container } from "../components/ui";
import { ErrorBlock, LoadingBlock } from "../components/ui/QueryState";
import { api, ApiRequestError } from "../lib/api";
import { dayParts, formatLongDate, formatTime } from "../lib/format";
import { useSlots, useTherapists, useTopics } from "../lib/queries";
import { useLanguage } from "../lib/useLanguage";

const isModality = (v: string | null): v is Modality => MODALITIES.includes(v as Modality);

function StepCard({
  number,
  title,
  disabled,
  children,
}: {
  number: number;
  title: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`step-${number}`}
      className={`rounded-3xl bg-white p-6 shadow-soft transition sm:p-8 ${disabled ? "opacity-50" : ""}`}
      aria-disabled={disabled || undefined}
    >
      <h2 id={`step-${number}`} className="flex items-center gap-3 text-2xl">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-plum font-sans text-base font-bold text-white">
          {number}
        </span>
        {title}
      </h2>
      {!disabled && <div className="mt-6">{children}</div>}
    </section>
  );
}

export default function BookingPage() {
  const { t } = useTranslation();
  const { lang, pick } = useLanguage();
  const reduce = useReducedMotion();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();

  const slug = params.get("terapeuta") ?? undefined;
  const modalityParam = params.get("modalidad");

  const therapists = useTherapists();
  const topics = useTopics();
  const therapist = therapists.data?.find((th) => th.slug === slug);
  const modality: Modality | undefined =
    therapist && isModality(modalityParam) && therapist.modalities.includes(modalityParam)
      ? modalityParam
      : therapist?.modalities.length === 1
        ? therapist.modalities[0]
        : undefined;

  const slots = useSlots(therapist?.slug, modality);
  const daysWithSlots = slots.data?.days.filter((d) => d.slots.length > 0) ?? [];

  const [selectedDate, setSelectedDate] = useState<string | undefined>();
  const [slot, setSlot] = useState<Slot | undefined>();
  const activeDate =
    selectedDate && daysWithSlots.some((d) => d.date === selectedDate)
      ? selectedDate
      : daysWithSlots[0]?.date;
  const activeDay = daysWithSlots.find((d) => d.date === activeDate);

  const [form, setForm] = useState({
    patientName: "",
    patientEmail: "",
    patientPhone: "",
    forWhom: "self" as ForWhom,
    reasonTopic: "",
    consent: false,
    website: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [alert, setAlert] = useState<string>();

  const updateParams = (next: Record<string, string | undefined>) => {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) merged.set(k, v);
      else merged.delete(k);
    }
    setParams(merged, { replace: true });
    setSlot(undefined);
    setSelectedDate(undefined);
  };

  const fieldMessages = {
    patientName: t("forms.errors.name"),
    patientEmail: t("forms.errors.email"),
    patientPhone: t("forms.errors.phone"),
    consent: t("forms.errors.consent"),
  };

  const booking = useMutation({
    mutationFn: api.createAppointment,
    onError: (error) => {
      if (error instanceof ApiRequestError && error.status === 409) {
        setAlert(t("booking.taken"));
        setSlot(undefined);
        void queryClient.invalidateQueries({ queryKey: ["slots"] });
        return;
      }
      if (error instanceof ApiRequestError && error.details.length > 0) {
        setErrors(collectFieldErrors(error.details, fieldMessages));
      }
      setAlert(submitErrorMessage(error, t));
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setAlert(undefined);
    if (!therapist || !slot || !modality) return;
    const input = {
      therapistSlug: therapist.slug,
      startsAt: slot.startsAt,
      modality,
      ...form,
      reasonTopic: form.reasonTopic || undefined,
      website: form.website || undefined,
    };
    const parsed = appointmentInputSchema.safeParse(input);
    if (!parsed.success) {
      setErrors(
        collectFieldErrors(
          parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
          fieldMessages,
        ),
      );
      setAlert(t("forms.errors.generic"));
      return;
    }
    setErrors({});
    booking.mutate(parsed.data as Parameters<typeof api.createAppointment>[0]);
  };

  if (booking.isSuccess) {
    return (
      <BookingSuccess
        result={booking.data}
        onAnother={() => {
          booking.reset();
          setSlot(undefined);
          void queryClient.invalidateQueries({ queryKey: ["slots"] });
        }}
      />
    );
  }

  return (
    <>
      <title>{t("meta.bookingTitle")}</title>
      <section className="relative overflow-clip py-14">
        <Blob
          className="pointer-events-none absolute -top-32 -left-40 hidden w-[520px] text-lilac/50 md:block"
          variant={1}
        />
        <Container className="relative">
          <h1 className="text-5xl sm:text-6xl">{t("booking.title")}</h1>
          <p className="mt-4 max-w-2xl text-lg">{t("booking.intro")}</p>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-6">
              {/* 1. Terapeuta y modalidad */}
              <StepCard number={1} title={t("booking.steps.therapist")}>
                {therapists.isPending ? (
                  <LoadingBlock className="h-40" />
                ) : therapists.isError ? (
                  <ErrorBlock onRetry={() => void therapists.refetch()} />
                ) : (
                  <>
                    <fieldset>
                      <legend className="mb-3 font-semibold">{t("booking.chooseTherapist")}</legend>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {therapists.data.map((th) => {
                          const checked = th.slug === therapist?.slug;
                          return (
                            <label
                              key={th.slug}
                              className={`relative flex cursor-pointer items-center gap-3 rounded-2xl p-3 ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-plum ${
                                checked
                                  ? "bg-plum text-white ring-plum"
                                  : "bg-blush/50 ring-lilac/60 hover:ring-plum"
                              }`}
                            >
                              <input
                                type="radio"
                                name="therapist"
                                className="sr-only"
                                checked={checked}
                                onChange={() =>
                                  updateParams({ terapeuta: th.slug, modalidad: undefined })
                                }
                              />
                              <TherapistAvatar therapist={th} className="h-12 w-12 ring-2" />
                              <span className="min-w-0">
                                <span className="block font-semibold">{th.fullName}</span>
                                <span
                                  className={`block truncate text-sm ${checked ? "text-white/80" : "text-plum/70"}`}
                                >
                                  {pick(th.title)}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                    <p className="mt-4 text-sm text-plum/75">
                      {t("booking.notSure")}{" "}
                      <Link
                        to="/encuentra-tu-terapeuta"
                        className="inline-flex items-center gap-1 font-semibold underline"
                      >
                        <Compass aria-hidden="true" className="h-4 w-4" />
                        {t("booking.tryMatch")}
                      </Link>
                    </p>

                    {therapist && (
                      <fieldset className="mt-6">
                        <legend className="mb-3 font-semibold">{t("booking.modality")}</legend>
                        <div className="flex flex-wrap gap-2">
                          {therapist.modalities.map((m) => (
                            <button
                              key={m}
                              type="button"
                              aria-pressed={modality === m}
                              onClick={() => updateParams({ modalidad: m })}
                              className={`rounded-full px-5 py-2 font-semibold transition ${
                                modality === m
                                  ? "bg-plum text-white"
                                  : "bg-white ring-1 ring-lilac/70 hover:ring-plum"
                              }`}
                            >
                              {t(`modalities.${m}`)}
                            </button>
                          ))}
                        </div>
                      </fieldset>
                    )}
                  </>
                )}
              </StepCard>

              {/* 2. Día y hora */}
              <StepCard
                number={2}
                title={t("booking.steps.slot")}
                disabled={!therapist || !modality}
              >
                {slots.isPending ? (
                  <LoadingBlock className="h-40" />
                ) : slots.isError ? (
                  <ErrorBlock onRetry={() => void slots.refetch()} />
                ) : daysWithSlots.length === 0 ? (
                  <p className="flex items-center gap-2 text-plum/80">
                    <CalendarX2 aria-hidden="true" className="h-5 w-5 text-lilac-deep" />
                    {t("booking.noSlots")}
                  </p>
                ) : (
                  <>
                    <fieldset>
                      <legend className="mb-3 font-semibold">{t("booking.pickDay")}</legend>
                      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                        {daysWithSlots.map((day) => {
                          const parts = dayParts(day.date, lang);
                          const active = day.date === activeDate;
                          return (
                            <button
                              key={day.date}
                              type="button"
                              aria-pressed={active}
                              aria-label={`${formatLongDate(day.slots[0]!.startsAt, lang)} · ${t("booking.slotsCount", { count: day.slots.length })}`}
                              onClick={() => {
                                setSelectedDate(day.date);
                                setSlot(undefined);
                              }}
                              className={`flex w-20 shrink-0 flex-col items-center rounded-2xl px-2 py-3 transition ${
                                active
                                  ? "bg-plum text-white shadow-soft"
                                  : "bg-blush ring-1 ring-lilac/60 hover:ring-plum"
                              }`}
                            >
                              <span className="text-xs font-semibold uppercase">
                                {parts.weekday}
                              </span>
                              <span className="font-display text-2xl leading-tight">
                                {parts.day}
                              </span>
                              <span className="text-xs">{parts.month}</span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    {activeDay && (
                      <fieldset className="mt-5">
                        <legend className="mb-3 font-semibold">
                          {t("booking.pickTime")} ·{" "}
                          {formatLongDate(activeDay.slots[0]!.startsAt, lang)}
                        </legend>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                          {activeDay.slots.map((s) => (
                            <button
                              key={s.startsAt}
                              type="button"
                              aria-pressed={slot?.startsAt === s.startsAt}
                              onClick={() => {
                                setSlot(s);
                                setAlert(undefined);
                              }}
                              className={`rounded-xl py-2.5 font-semibold tabular-nums transition ${
                                slot?.startsAt === s.startsAt
                                  ? "bg-plum text-white"
                                  : "bg-white ring-1 ring-lilac/70 hover:ring-plum"
                              }`}
                            >
                              {s.time}
                            </button>
                          ))}
                        </div>
                      </fieldset>
                    )}
                  </>
                )}
              </StepCard>

              {/* 3. Datos */}
              <StepCard number={3} title={t("booking.steps.details")} disabled={!slot}>
                <form noValidate onSubmit={submit} className="relative space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label={t("forms.fields.name")} error={errors.patientName}>
                      {(p) => (
                        <TextInput
                          {...p}
                          invalid={p["aria-invalid"]}
                          autoComplete="name"
                          value={form.patientName}
                          onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                        />
                      )}
                    </Field>
                    <Field label={t("forms.fields.email")} error={errors.patientEmail}>
                      {(p) => (
                        <TextInput
                          {...p}
                          invalid={p["aria-invalid"]}
                          type="email"
                          autoComplete="email"
                          value={form.patientEmail}
                          onChange={(e) => setForm({ ...form, patientEmail: e.target.value })}
                        />
                      )}
                    </Field>
                    <Field label={t("forms.fields.phone")} error={errors.patientPhone}>
                      {(p) => (
                        <TextInput
                          {...p}
                          invalid={p["aria-invalid"]}
                          type="tel"
                          autoComplete="tel"
                          placeholder="+56 9 1234 5678"
                          value={form.patientPhone}
                          onChange={(e) => setForm({ ...form, patientPhone: e.target.value })}
                        />
                      )}
                    </Field>
                    <Field label={t("booking.forWhom")}>
                      {(p) => (
                        <Select
                          {...p}
                          value={form.forWhom}
                          onChange={(e) => setForm({ ...form, forWhom: e.target.value as ForWhom })}
                        >
                          {FOR_WHOM.map((v) => (
                            <option key={v} value={v}>
                              {t(`match.forWhom.${v}`)}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  </div>
                  <Field label={t("booking.reason")} optional hint={t("booking.reasonHint")}>
                    {(p) => (
                      <Select
                        {...p}
                        value={form.reasonTopic}
                        onChange={(e) => setForm({ ...form, reasonTopic: e.target.value })}
                      >
                        <option value="">{t("booking.reasonNone")}</option>
                        {topics.data?.map((topic) => (
                          <option key={topic.slug} value={topic.slug}>
                            {lang === "en" ? topic.nameEn : topic.nameEs}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <ConsentCheckbox
                    checked={form.consent}
                    onChange={(consent) => setForm({ ...form, consent })}
                    error={errors.consent}
                  />
                  <Honeypot
                    value={form.website}
                    onChange={(website) => setForm({ ...form, website })}
                  />
                  {alert && <FormAlert>{alert}</FormAlert>}
                  <Button type="submit" disabled={booking.isPending} className="w-full sm:w-auto">
                    <CalendarHeart aria-hidden="true" className="h-5 w-5" />
                    {booking.isPending ? t("forms.sending") : t("booking.submit")}
                  </Button>
                </form>
              </StepCard>
              {alert && !slot && therapist && modality && <FormAlert>{alert}</FormAlert>}
            </div>

            {/* Resumen */}
            <aside aria-label={t("booking.summary")} className="h-fit lg:sticky lg:top-24">
              <motion.div
                layout={!reduce}
                className="rounded-3xl bg-plum p-6 text-white shadow-lift"
              >
                <h2 className="font-sans text-sm font-bold tracking-wide text-lilac uppercase">
                  {t("booking.summary")}
                </h2>
                {therapist ? (
                  <div className="mt-4 flex items-center gap-3">
                    <TherapistAvatar therapist={therapist} className="h-14 w-14 ring-2" />
                    <div>
                      <p className="font-display text-lg leading-tight">{therapist.fullName}</p>
                      <p className="text-sm text-white/75">{pick(therapist.title)}</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-white/70">{t("booking.chooseTherapist")}</p>
                )}
                <dl className="mt-5 space-y-2 text-sm">
                  {modality && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-white/70">{t("booking.modality")}</dt>
                      <dd className="font-semibold">{t(`modalities.${modality}`)}</dd>
                    </div>
                  )}
                  {slot && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-white/70">
                        <CalendarCheck2 aria-hidden="true" className="inline h-4 w-4" />
                      </dt>
                      <dd className="text-right font-semibold">
                        {formatLongDate(slot.startsAt, lang)}
                        <br />
                        {formatTime(slot.startsAt, lang)}–{formatTime(slot.endsAt, lang)}
                      </dd>
                    </div>
                  )}
                </dl>
                <p className="mt-5 flex gap-2 border-t border-white/15 pt-4 text-xs text-white/70">
                  <Info aria-hidden="true" className="h-4 w-4 shrink-0" />
                  {t("booking.demoNote")}
                </p>
              </motion.div>
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}

function BookingSuccess({
  result,
  onAnother,
}: {
  result: AppointmentResponse;
  onAnother: () => void;
}) {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  return (
    <section className="py-20">
      <title>{t("meta.bookingTitle")}</title>
      <Container className="max-w-xl">
        <div className="rounded-3xl bg-white p-8 text-center shadow-soft" role="status">
          <CheckCircle2 aria-hidden="true" className="mx-auto h-14 w-14 text-emerald-600" />
          <h1 className="mt-4 text-4xl">{t("booking.successTitle")}</h1>
          <p className="mt-3 text-lg">{t("booking.successText")}</p>
          <dl className="mt-6 space-y-2 rounded-2xl bg-blush p-5 text-left">
            <div className="flex justify-between gap-3">
              <dt className="text-plum/70">{t("booking.reference")}</dt>
              <dd className="font-mono font-bold tracking-wider">{result.reference}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-plum/70">{t("nav.therapists")}</dt>
              <dd className="font-semibold">Ps. {result.therapist.fullName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-plum/70">{t("booking.steps.slot")}</dt>
              <dd className="text-right font-semibold">
                {formatLongDate(result.startsAt, lang)}, {formatTime(result.startsAt, lang)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-plum/70">{t("booking.modality")}</dt>
              <dd className="font-semibold">{t(`modalities.${result.modality}`)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-plum/65">{t("booking.demoNote")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="secondary" onClick={onAnother}>
              {t("booking.another")}
            </Button>
            <ButtonLink to="/">{t("common.backHome")}</ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
