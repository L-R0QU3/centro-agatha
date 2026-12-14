import { CENTER_HOURS, CENTER_INFO } from "@centro-agatha/shared";
import {
  ArrowRight,
  Clock,
  HandHeart,
  HeartHandshake,
  Layers,
  Mail,
  MapPin,
  MessageCircle,
  MonitorSmartphone,
  Presentation,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Video,
  Waypoints,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TherapistCard } from "../../components/therapists/TherapistCard";
import {
  Blob,
  ButtonLink,
  Container,
  DemoBadge,
  Reveal,
  SectionHeading,
} from "../../components/ui";
import { ErrorBlock, LoadingBlock } from "../../components/ui/QueryState";
import { formatOpeningHours, mapsLink, whatsappLink } from "../../lib/format";
import { useTestimonials, useTherapists } from "../../lib/queries";
import { useLanguage } from "../../lib/useLanguage";

// ---------------------------------------------------------------------------
// Nuestra comunidad te invita a: misión, visión y valores
// ---------------------------------------------------------------------------

export function Community() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"mission" | "vision">("mission");
  const values = t("home.community.values", { returnObjects: true });
  const orbs = ["orb-pink", "orb-blue", "orb-coral"];

  return (
    <section aria-labelledby="community-title" className="relative overflow-hidden py-20">
      <Blob
        className="pointer-events-none absolute top-24 -left-40 w-[440px] text-lilac/60"
        variant={1}
      />
      <Container className="relative">
        <SectionHeading id="community-title" title={t("home.community.title")} />
        <div className="mt-12 grid gap-10 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <div className="rounded-2xl bg-white p-7 shadow-soft sm:p-8">
              <p className="text-lg leading-relaxed">{t("home.community.intro")}</p>

              <div
                role="tablist"
                aria-label={`${t("home.community.missionLabel")} / ${t("home.community.visionLabel")}`}
                className="mt-6 inline-flex rounded-xl bg-lilac-soft p-1"
              >
                {(["mission", "vision"] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    id={`tab-${key}`}
                    aria-selected={tab === key}
                    aria-controls={`panel-${key}`}
                    onClick={() => setTab(key)}
                    className={`rounded-lg px-5 py-2 font-semibold transition ${
                      tab === key ? "bg-plum text-white shadow-sm" : "text-plum hover:bg-white/70"
                    }`}
                  >
                    {t(`home.community.${key}Label`)}
                  </button>
                ))}
              </div>
              <p
                role="tabpanel"
                id={`panel-${tab}`}
                aria-labelledby={`tab-${tab}`}
                className="mt-4 min-h-[4.5rem] text-plum/90"
              >
                {t(`home.community.${tab}`)}
              </p>
            </div>
          </Reveal>

          <ul className="divide-y divide-plum/15">
            {values.map((value, i) => (
              <li key={value}>
                <Reveal delay={i * 0.1} className="flex items-center gap-5 py-6">
                  <span aria-hidden="true" className={`orb ${orbs[i]} h-14 w-14 shrink-0`} />
                  <p className="text-lg">{value}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

// ---------------------------------------------------------------------------
// ¿Qué te proponemos?
// ---------------------------------------------------------------------------

export function Proposals() {
  const { t } = useTranslation();
  const items = t("home.proposals.items", { returnObjects: true });
  const icons = [Video, HandHeart, ShieldCheck, Layers, HeartHandshake];

  return (
    <section aria-labelledby="proposals-title" className="bg-white py-20">
      <Container>
        <SectionHeading id="proposals-title" title={t("home.proposals.title")} />
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {items.map((item, i) => {
            const Icon = icons[i] ?? Sparkles;
            return (
              <li key={item}>
                <Reveal
                  delay={i * 0.07}
                  className="flex h-full flex-col items-center gap-4 rounded-2xl bg-blush px-5 py-8 text-center"
                >
                  <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-plum shadow-soft">
                    <Icon aria-hidden="true" className="h-8 w-8" strokeWidth={1.6} />
                  </span>
                  <p className="font-semibold">{item}</p>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Tu experiencia con la psicoterapia + Enlace Vincular
// ---------------------------------------------------------------------------

export function Experience() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="experience-title" className="py-20">
      <Container className="grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-center">
        <Reveal>
          <SectionHeading id="experience-title" title={t("home.experience.title")} align="left" />
          <p className="mt-6 text-lg leading-relaxed">{t("home.experience.text1")}</p>
          <p className="mt-4 text-lg leading-relaxed">{t("home.experience.text2")}</p>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="relative overflow-hidden rounded-3xl bg-plum p-8 text-white shadow-lift sm:p-10">
            <span
              aria-hidden="true"
              className="orb orb-pink absolute -top-10 -right-10 h-40 w-40 opacity-60"
            />
            <Waypoints aria-hidden="true" className="relative h-10 w-10 text-lilac" />
            <h3 className="relative mt-4 text-3xl">{t("home.experience.linkTitle")}</h3>
            <p className="relative mt-4 text-white/85">{t("home.experience.linkText")}</p>
            <ButtonLink
              to="/contacto?motivo=enlace-vincular"
              variant="secondary"
              className="relative mt-7"
            >
              {t("home.experience.linkCta")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </ButtonLink>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Nuestros terapeutas (vista previa con datos de la API)
// ---------------------------------------------------------------------------

export function TeamPreview() {
  const { t } = useTranslation();
  const points = t("home.team.points", { returnObjects: true });
  const { data, isPending, isError, refetch } = useTherapists();

  return (
    <section aria-labelledby="team-title" className="relative overflow-hidden bg-lilac-soft py-20">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <SectionHeading id="team-title" title={t("home.team.title")} align="left" />
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {points.map((point) => (
                <li key={point} className="flex gap-3">
                  <Blob variant={2} className="mt-1 h-5 w-5 shrink-0 text-lilac-deep" />
                  <p>{point}</p>
                </li>
              ))}
            </ul>
          </div>
          <img
            src="/illustrations/care.webp"
            alt=""
            width={414}
            height={300}
            loading="lazy"
            className="mx-auto w-72 lg:w-80"
          />
        </div>

        <div className="mt-12">
          {isPending ? (
            <div className="grid gap-6 md:grid-cols-3">
              <LoadingBlock className="h-80" />
              <LoadingBlock className="h-80" />
              <LoadingBlock className="h-80" />
            </div>
          ) : isError ? (
            <ErrorBlock onRetry={() => void refetch()} />
          ) : (
            <ul className="grid gap-6 md:grid-cols-3">
              {data.slice(0, 3).map((therapist, i) => (
                <li key={therapist.slug}>
                  <Reveal delay={i * 0.08} className="h-full">
                    <TherapistCard therapist={therapist} />
                  </Reveal>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-10 text-center">
            <ButtonLink to="/terapeutas">
              {t("home.team.cta")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Formas de atención
// ---------------------------------------------------------------------------

export function CareModes() {
  const { t } = useTranslation();
  const items = t("home.care.items", { returnObjects: true });
  const icons = [MonitorSmartphone, HeartHandshake, Stethoscope, Presentation];

  return (
    <section aria-labelledby="care-title" className="py-20">
      <Container>
        <SectionHeading id="care-title" title={t("home.care.title")} />
        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item, i) => {
            const Icon = icons[i] ?? Sparkles;
            return (
              <li key={item.title}>
                <Reveal
                  delay={i * 0.08}
                  className="h-full rounded-2xl border-t-4 border-lilac bg-white p-6 shadow-soft"
                >
                  <Icon aria-hidden="true" className="h-9 w-9 text-lilac-deep" strokeWidth={1.6} />
                  <h3 className="mt-4 text-xl leading-snug">{item.title}</h3>
                  <p className="mt-3 text-plum/85">{item.text}</p>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Testimonios (demo)
// ---------------------------------------------------------------------------

export function Testimonials() {
  const { t } = useTranslation();
  const { data } = useTestimonials();
  if (!data || data.length === 0) return null;

  return (
    <section aria-labelledby="testimonials-title" className="bg-white py-20">
      <Container>
        <SectionHeading id="testimonials-title" title={t("home.testimonials.title")} />
        <p className="mt-3 flex items-center justify-center gap-2 text-sm text-plum/70">
          <DemoBadge /> {t("home.testimonials.note")}
        </p>
        <ul className="mt-10 grid gap-6 sm:grid-cols-2">
          {data.map((item, i) => (
            <li key={item.authorAlias}>
              <Reveal delay={i * 0.06}>
                <figure className="h-full rounded-2xl bg-blush p-6">
                  <blockquote className="text-lg">“{item.text}”</blockquote>
                  <figcaption className="mt-3 font-semibold text-lilac-deep">
                    — {item.authorAlias}
                  </figcaption>
                </figure>
              </Reveal>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Banda con frase
// ---------------------------------------------------------------------------

export function QuoteBand() {
  const { t } = useTranslation();
  return (
    <section className="band-dots py-20 text-white">
      <Container>
        <Reveal>
          <p className="mx-auto max-w-3xl text-center font-display text-3xl leading-snug sm:text-4xl">
            “{t("home.quoteBand")}”
          </p>
        </Reveal>
      </Container>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Ubicación, horario y contacto
// ---------------------------------------------------------------------------

export function Location() {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const hours = formatOpeningHours(CENTER_HOURS, lang);

  return (
    <section aria-labelledby="location-title" className="py-20">
      <Container>
        <SectionHeading id="location-title" title={t("home.location.title")} />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          <Reveal className="rounded-2xl bg-white p-7 shadow-soft">
            <MapPin aria-hidden="true" className="h-8 w-8 text-lilac-deep" />
            <h3 className="mt-3 text-xl">{t("home.location.address")}</h3>
            <p className="mt-2">{CENTER_INFO.address}</p>
            <a
              href={mapsLink(CENTER_INFO.address)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline"
            >
              {t("home.location.map")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
          </Reveal>

          <Reveal delay={0.08} className="rounded-2xl bg-white p-7 shadow-soft">
            <Clock aria-hidden="true" className="h-8 w-8 text-lilac-deep" />
            <h3 className="mt-3 text-xl">{t("home.location.hours")}</h3>
            <dl className="mt-2 space-y-1">
              {hours.map((row) => (
                <div key={row.label} className="flex justify-between gap-4">
                  <dt>{row.label}</dt>
                  <dd className="font-semibold tabular-nums">{row.range}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal delay={0.16} className="rounded-2xl bg-white p-7 shadow-soft">
            <Mail aria-hidden="true" className="h-8 w-8 text-lilac-deep" />
            <h3 className="mt-3 text-xl">{t("home.location.contact")}</h3>
            <ul className="mt-2 space-y-2">
              <li>
                <a href={`mailto:${CENTER_INFO.email}`} className="hover:underline">
                  {CENTER_INFO.email}
                </a>
              </li>
              <li>
                <a
                  href={whatsappLink(CENTER_INFO.whatsapp)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 hover:underline"
                >
                  <MessageCircle aria-hidden="true" className="h-4 w-4" />
                  {CENTER_INFO.whatsappDisplay}
                </a>
              </li>
            </ul>
            <p className="mt-3 text-sm text-plum/65">{t("footer.demoContact")}</p>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
