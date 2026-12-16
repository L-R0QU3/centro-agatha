import { CENTER_HOURS, CENTER_INFO, contactInputSchema } from "@centro-agatha/shared";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Clock, Mail, MapPin, MessageCircle, Send, ShieldAlert } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import {
  ConsentCheckbox,
  Field,
  FormAlert,
  Honeypot,
  TextArea,
  TextInput,
} from "../components/forms";
import { collectFieldErrors, type FieldErrors, submitErrorMessage } from "../lib/form-errors";
import { Blob, Button, Container } from "../components/ui";
import { api, ApiRequestError } from "../lib/api";
import { formatOpeningHours, mapsLink, whatsappLink } from "../lib/format";
import { useLanguage } from "../lib/useLanguage";

export default function ContactPage() {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const [params] = useSearchParams();
  const initialMessage =
    params.get("motivo") === "enlace-vincular" ? t("contact.enlacePrefill") : "";

  const empty = {
    name: "",
    email: "",
    phone: "",
    message: initialMessage,
    consent: false,
    website: "",
  };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [alert, setAlert] = useState<string>();

  const fieldMessages = {
    name: t("forms.errors.name"),
    email: t("forms.errors.email"),
    phone: t("forms.errors.phone"),
    message: t("forms.errors.message"),
    consent: t("forms.errors.consent"),
  };

  const send = useMutation({
    mutationFn: api.contact,
    onError: (error) => {
      if (error instanceof ApiRequestError && error.details.length > 0) {
        setErrors(collectFieldErrors(error.details, fieldMessages));
      }
      setAlert(submitErrorMessage(error, t));
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setAlert(undefined);
    const input = { ...form, website: form.website || undefined };
    const parsed = contactInputSchema.safeParse(input);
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
    send.mutate(input as Parameters<typeof api.contact>[0]);
  };

  const hours = formatOpeningHours(CENTER_HOURS, lang);

  return (
    <>
      <title>{t("meta.contactTitle")}</title>
      <section className="relative overflow-clip py-14">
        <Blob
          className="pointer-events-none absolute -top-32 -right-40 hidden w-[520px] text-lilac/50 md:block"
          variant={0}
        />
        <Container className="relative">
          <h1 className="text-5xl sm:text-6xl">{t("contact.title")}</h1>
          <p className="mt-4 max-w-2xl text-lg">{t("contact.intro")}</p>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="rounded-3xl bg-white p-6 shadow-soft sm:p-8">
              {send.isSuccess ? (
                <div role="status" className="py-8 text-center">
                  <CheckCircle2 aria-hidden="true" className="mx-auto h-14 w-14 text-emerald-600" />
                  <h2 className="mt-4 text-3xl">{t("contact.successTitle")}</h2>
                  <p className="mt-3 text-lg">{t("contact.successText")}</p>
                  <p className="mt-2 text-sm text-plum/65">{t("contact.demoNote")}</p>
                  <Button
                    variant="secondary"
                    className="mt-6"
                    onClick={() => {
                      setForm({ ...empty, message: "" });
                      send.reset();
                    }}
                  >
                    {t("contact.another")}
                  </Button>
                </div>
              ) : (
                <form noValidate onSubmit={submit} className="relative space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label={t("forms.fields.name")} error={errors.name}>
                      {(p) => (
                        <TextInput
                          {...p}
                          invalid={p["aria-invalid"]}
                          autoComplete="name"
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                      )}
                    </Field>
                    <Field label={t("forms.fields.email")} error={errors.email}>
                      {(p) => (
                        <TextInput
                          {...p}
                          invalid={p["aria-invalid"]}
                          type="email"
                          autoComplete="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                        />
                      )}
                    </Field>
                  </div>
                  <Field label={t("forms.fields.phone")} optional error={errors.phone}>
                    {(p) => (
                      <TextInput
                        {...p}
                        invalid={p["aria-invalid"]}
                        type="tel"
                        autoComplete="tel"
                        placeholder="+56 9 1234 5678"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    )}
                  </Field>
                  <Field
                    label={t("forms.fields.message")}
                    error={errors.message}
                    hint={t("contact.noClinical")}
                  >
                    {(p) => (
                      <TextArea
                        {...p}
                        invalid={p["aria-invalid"]}
                        maxLength={2000}
                        value={form.message}
                        onChange={(e) => setForm({ ...form, message: e.target.value })}
                      />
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
                  <Button type="submit" disabled={send.isPending}>
                    <Send aria-hidden="true" className="h-4 w-4" />
                    {send.isPending ? t("forms.sending") : t("contact.submit")}
                  </Button>
                </form>
              )}
            </div>

            <aside className="space-y-4">
              <h2 className="font-sans text-sm font-bold tracking-wide text-lilac-deep uppercase">
                {t("contact.otherWays")}
              </h2>
              <a
                href={whatsappLink(CENTER_INFO.whatsapp)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-2xl bg-white p-5 shadow-soft hover:ring-1 hover:ring-plum"
              >
                <MessageCircle aria-hidden="true" className="h-6 w-6 text-lilac-deep" />
                <span>
                  <span className="block font-semibold">WhatsApp</span>
                  {CENTER_INFO.whatsappDisplay}
                </span>
              </a>
              <a
                href={`mailto:${CENTER_INFO.email}`}
                className="flex items-center gap-3 rounded-2xl bg-white p-5 shadow-soft hover:ring-1 hover:ring-plum"
              >
                <Mail aria-hidden="true" className="h-6 w-6 text-lilac-deep" />
                <span>
                  <span className="block font-semibold">{t("forms.fields.email")}</span>
                  {CENTER_INFO.email}
                </span>
              </a>
              <a
                href={mapsLink(CENTER_INFO.address)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-2xl bg-white p-5 shadow-soft hover:ring-1 hover:ring-plum"
              >
                <MapPin aria-hidden="true" className="h-6 w-6 text-lilac-deep" />
                <span>{CENTER_INFO.address}</span>
              </a>
              <div className="flex items-start gap-3 rounded-2xl bg-white p-5 shadow-soft">
                <Clock aria-hidden="true" className="h-6 w-6 shrink-0 text-lilac-deep" />
                <dl className="w-full space-y-1">
                  {hours.map((row) => (
                    <div key={row.label} className="flex justify-between gap-3">
                      <dt>{row.label}</dt>
                      <dd className="font-semibold tabular-nums">{row.range}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p className="flex gap-2 text-sm text-plum/65">
                <ShieldAlert aria-hidden="true" className="h-4 w-4 shrink-0" />
                {t("footer.demoContact")}
              </p>
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}
