import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, type LinkProps } from "react-router";

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export function Container({ className = "", ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={`mx-auto w-full max-w-6xl px-5 sm:px-8 ${className}`} {...props} />;
}

export function SectionHeading({
  title,
  eyebrow,
  align = "center",
  id,
}: {
  title: string;
  eyebrow?: string;
  align?: "center" | "left";
  id?: string;
}) {
  return (
    <div className={align === "center" ? "text-center" : ""}>
      {eyebrow && (
        <p className="mb-3 text-sm font-semibold tracking-wide text-lilac-deep uppercase">
          {eyebrow}
        </p>
      )}
      <h2 id={id} className="text-3xl leading-tight sm:text-4xl">
        {title}
      </h2>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Botones (como enlaces: toda la navegación del sitio es con <Link>)
// ---------------------------------------------------------------------------

type Variant = "primary" | "secondary" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-plum text-white shadow-soft hover:bg-plum-soft hover:shadow-lift",
  secondary: "bg-white text-plum ring-1 ring-lilac hover:ring-plum hover:shadow-soft",
  ghost: "text-plum underline-offset-4 hover:underline",
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-semibold transition duration-200 motion-safe:hover:-translate-y-0.5";

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: LinkProps & { variant?: Variant }) {
  return <Link className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`${base} ${variants[variant]} disabled:opacity-60 ${className}`}
      {...props}
    />
  );
}

// ---------------------------------------------------------------------------
// Etiquetas
// ---------------------------------------------------------------------------

export function Tag({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-lilac-soft px-3 py-1 text-sm text-plum ${className}`}
    >
      {children}
    </span>
  );
}

/** Insignia "Demo": marca todo contenido ficticio creado para el portafolio. */
export function DemoBadge({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      title={t("common.demoTitle")}
      className={`inline-flex items-center gap-1 rounded-full border border-dashed border-lilac-deep/60 bg-white/70 px-2 py-0.5 text-xs font-semibold tracking-wide text-lilac-deep uppercase ${className}`}
    >
      <Sparkles aria-hidden="true" className="h-3 w-3" />
      {t("common.demo")}
      <span className="sr-only">: {t("common.demoTitle")}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Decoración
// ---------------------------------------------------------------------------

/** Mancha orgánica lila, como las del diseño original. Solo decorativa. */
export function Blob({
  className = "",
  variant = 0,
  color = "currentColor",
}: {
  className?: string;
  variant?: 0 | 1 | 2;
  color?: string;
}) {
  const paths = [
    "M421 79c58 54 82 152 47 232s-133 140-231 135S49 386 22 300 18 104 92 50 363 25 421 79z",
    "M407 61c63 47 92 141 62 225s-121 157-220 160S54 389 25 301 43 93 117 44s227-30 290 17z",
    "M436 116c40 74 20 177-46 238S217 433 136 392 7 260 31 168 134 24 236 22s160 20 200 94z",
  ];
  return (
    <svg viewBox="0 0 500 460" aria-hidden="true" className={className}>
      <path d={paths[variant]} fill={color} />
    </svg>
  );
}

/** Aparición suave al hacer scroll. Respeta "reducir movimiento" del sistema. */
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.55, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}
