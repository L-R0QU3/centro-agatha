import { AlertCircle } from "lucide-react";
import { type ComponentPropsWithoutRef, type ReactNode, useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

const inputClass = (invalid: boolean) =>
  `w-full rounded-xl border-0 bg-white px-4 py-3 text-plum ring-1 transition placeholder:text-plum/40 focus:ring-2 focus:ring-plum ${
    invalid ? "ring-rose-500" : "ring-lilac/70"
  }`;

/** Campo con etiqueta, ayuda y error, enlazados con aria-describedby. */
export function Field({
  label,
  error,
  hint,
  optional,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const { t } = useTranslation();
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
        {optional && (
          <span className="ml-1 text-sm font-normal text-plum/60">({t("forms.optional")})</span>
        )}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy || undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-plum/65">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          className="mt-1 flex items-center gap-1 text-sm font-semibold text-rose-700"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4" />
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  invalid,
  ...props
}: ComponentPropsWithoutRef<"input"> & { invalid?: boolean }) {
  return <input className={inputClass(Boolean(invalid))} {...props} />;
}

export function TextArea({
  invalid,
  ...props
}: ComponentPropsWithoutRef<"textarea"> & { invalid?: boolean }) {
  return <textarea className={`${inputClass(Boolean(invalid))} min-h-36`} {...props} />;
}

export function Select({
  invalid,
  ...props
}: ComponentPropsWithoutRef<"select"> & { invalid?: boolean }) {
  return <select className={inputClass(Boolean(invalid))} {...props} />;
}

/** Casilla de consentimiento con enlace al aviso de privacidad. */
export function ConsentCheckbox({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div>
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-1 h-5 w-5 shrink-0 accent-plum"
        />
        <label htmlFor={id} className="text-sm leading-relaxed">
          {t("forms.consent")}{" "}
          <Link to="/privacidad" target="_blank" className="font-semibold underline">
            {t("forms.privacyLink")}
          </Link>{" "}
          {t("forms.consentTail")}
        </label>
      </div>
      {error && (
        <p
          id={`${id}-error`}
          className="mt-1 flex items-center gap-1 text-sm font-semibold text-rose-700"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Campo trampa anti-bots: invisible y fuera del orden de tabulación. */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Sitio web
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}

export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-rose-800"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
      {children}
    </p>
  );
}
