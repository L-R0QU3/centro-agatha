import { motion, useReducedMotion } from "framer-motion";
import { CalendarHeart, Compass, Quote } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Blob, ButtonLink, Container } from "../../components/ui";

export function Hero() {
  const { t } = useTranslation();
  const reduce = useReducedMotion();

  const fadeUp = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, ease: "easeOut" as const, delay },
        };

  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <Blob
        className="pointer-events-none absolute -top-24 -right-40 hidden w-[560px] text-lilac/70 md:block lg:w-[720px]"
        variant={0}
      />
      <Blob
        className="pointer-events-none absolute top-1/3 -left-56 w-[380px] text-blush-strong"
        variant={2}
      />

      <Container className="relative grid items-center gap-12 py-16 md:grid-cols-[1.1fr_0.9fr] md:py-24">
        <div>
          <motion.p
            {...fadeUp(0)}
            className="mb-4 inline-block rounded-full bg-white/80 px-4 py-1.5 text-sm font-semibold text-lilac-deep"
          >
            {t("home.hero.eyebrow")}
          </motion.p>
          <motion.h1
            {...fadeUp(0.08)}
            id="hero-title"
            className="text-5xl leading-[1.05] sm:text-6xl lg:text-7xl"
          >
            {t("home.hero.title")}
          </motion.h1>
          <motion.div
            {...fadeUp(0.16)}
            className="mt-5 h-1 w-24 rounded-full bg-plum"
            aria-hidden="true"
          />
          <motion.p {...fadeUp(0.22)} className="mt-6 max-w-xl text-lg leading-relaxed">
            {t("home.hero.text")}
          </motion.p>
          <motion.div {...fadeUp(0.3)} className="mt-8 flex flex-wrap gap-3">
            <ButtonLink to="/encuentra-tu-terapeuta">
              <Compass aria-hidden="true" className="h-5 w-5" />
              {t("home.hero.ctaMatch")}
            </ButtonLink>
            <ButtonLink to="/agenda" variant="secondary">
              <CalendarHeart aria-hidden="true" className="h-5 w-5" />
              {t("home.hero.ctaBook")}
            </ButtonLink>
          </motion.div>
        </div>

        {/* Composición: marca del logo en un círculo, rodeada de formas y orbes */}
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: "easeOut", delay: 0.15 }}
          className="relative mx-auto aspect-square w-full max-w-[420px]"
          aria-hidden="true"
        >
          <Blob className="absolute inset-0 h-full w-full text-lilac" variant={1} />
          <div className="absolute inset-[14%] grid place-items-center rounded-full bg-white shadow-lift">
            <img
              src="/illustrations/logo-mark.webp"
              alt=""
              width={266}
              height={277}
              className="w-[62%] motion-safe:animate-float"
            />
          </div>
          <span className="orb orb-pink absolute top-[6%] left-[4%] h-16 w-16 motion-safe:animate-float" />
          <span className="orb orb-blue absolute right-[2%] bottom-[18%] h-14 w-14 motion-safe:animate-float [animation-delay:1.5s]" />
          <span className="orb orb-coral absolute bottom-[2%] left-[18%] h-10 w-10 motion-safe:animate-float [animation-delay:3s]" />
        </motion.div>
      </Container>

      <Container className="relative pb-16">
        <motion.figure
          {...fadeUp(0.4)}
          className="relative mx-auto max-w-3xl rounded-2xl bg-white px-7 py-6 shadow-soft sm:px-10"
        >
          <Quote aria-hidden="true" className="absolute -top-4 left-6 h-8 w-8 text-lilac" />
          <blockquote className="font-display text-xl leading-snug sm:text-2xl">
            “{t("home.hero.quote")}”
          </blockquote>
          <figcaption className="mt-3 text-right text-sm font-semibold text-lilac-deep">
            — {t("home.hero.quoteAuthor")}
          </figcaption>
        </motion.figure>
      </Container>
    </section>
  );
}
