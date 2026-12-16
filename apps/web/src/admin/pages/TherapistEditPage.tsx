import {
  type AdminTherapist,
  AGE_GROUP_LABELS,
  AGE_GROUPS,
  AVATAR_OPTIONS,
  MODALITIES,
  MODALITY_LABELS,
  THERAPIST_GENDERS,
  type TherapistInput,
  therapistInputSchema,
} from "@centro-agatha/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Field, FormAlert, Select, TextArea, TextInput } from "../../components/forms";
import { Button } from "../../components/ui";
import { ErrorBlock, LoadingBlock } from "../../components/ui/QueryState";
import { useTopics } from "../../lib/queries";
import { adminApi } from "../api";
import { describeError, type PathErrors, pathErrors } from "../errors";
import { adminKeys } from "../hooks";
import { AdminPage, ChipGroup, Panel, SuccessNotice, Toggle } from "../ui";
import { AvailabilityEditor } from "./AvailabilityEditor";

const GENDER_LABELS = { female: "Mujer", male: "Hombre", non_binary: "No binario" } as const;

const EMPTY: TherapistInput = {
  slug: "",
  fullName: "",
  title: { es: "", en: "" },
  approach: { es: "", en: "" },
  bio: { es: "", en: "" },
  gender: "female",
  yearsExperience: 0,
  languages: ["es"],
  ageGroups: ["adult"],
  modalities: ["online"],
  offersCouples: false,
  isSupervisor: false,
  avatarUrl: "/avatars/placeholder.svg",
  isActive: true,
  sortOrder: 0,
  topics: [],
};

/** "María José Pérez" → "maria-jose-perez" */
const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

export default function TherapistEditPage() {
  const { id } = useParams();
  const isNew = !id;
  const therapist = useQuery({
    queryKey: adminKeys.therapist(id ?? "nuevo"),
    queryFn: ({ signal }) => adminApi.therapist(id!, signal),
    enabled: !isNew,
  });

  if (!isNew && therapist.isPending) return <LoadingBlock className="h-96" />;
  if (!isNew && therapist.isError) return <ErrorBlock onRetry={() => void therapist.refetch()} />;
  return <TherapistEditor key={id ?? "nuevo"} existing={therapist.data} />;
}

function TherapistEditor({ existing }: { existing?: AdminTherapist }) {
  const [params, setParams] = useSearchParams();
  const tab = existing && params.get("tab") === "horario" ? "schedule" : "profile";
  const title = existing ? existing.data.fullName : "Nuevo terapeuta";

  return (
    <AdminPage
      title={title}
      description={existing?.isDemo ? "Perfil de demostración (ficticio)." : undefined}
      actions={
        <Link
          to="/admin/terapeutas"
          className="inline-flex items-center gap-1 font-semibold hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Volver al listado
        </Link>
      }
    >
      {existing && (
        <div role="tablist" aria-label="Secciones del terapeuta" className="mb-5 flex gap-2">
          {(
            [
              ["profile", "Perfil"],
              ["schedule", "Horario y días libres"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() =>
                setParams(value === "schedule" ? { tab: "horario" } : {}, { replace: true })
              }
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                tab === value
                  ? "bg-plum text-white"
                  : "bg-white ring-1 ring-lilac/70 hover:ring-plum"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {tab === "schedule" && existing ? (
        <AvailabilityEditor therapist={existing} />
      ) : (
        <ProfileForm existing={existing} />
      )}
    </AdminPage>
  );
}

function ProfileForm({ existing }: { existing?: AdminTherapist }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const topics = useTopics();
  const [form, setForm] = useState<TherapistInput>(existing?.data ?? EMPTY);
  const [slugTouched, setSlugTouched] = useState(Boolean(existing));
  const [errors, setErrors] = useState<PathErrors>({});
  const [saved, setSaved] = useState(false);

  const save = useMutation({
    mutationFn: (input: TherapistInput) =>
      existing ? adminApi.updateTherapist(existing.id, input) : adminApi.createTherapist(input),
    onSuccess: (result) => {
      queryClient.setQueryData(adminKeys.therapist(result.id), result);
      void queryClient.invalidateQueries({ queryKey: adminKeys.therapists });
      void queryClient.invalidateQueries({ queryKey: adminKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: ["therapists"] });
      if (existing) {
        setForm(result.data);
        setSaved(true);
      } else {
        void navigate(`/admin/terapeutas/${result.id}?tab=horario`, { replace: true });
      }
    },
    onError: (error) => setErrors(describeError(error).fields),
  });

  const set = <K extends keyof TherapistInput>(key: K, value: TherapistInput[K]) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  };
  const setBilingual = (key: "title" | "approach" | "bio", lang: "es" | "en", value: string) =>
    set(key, { ...form[key], [lang]: value });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.reset();
    const parsed = therapistInputSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(pathErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  const topicWeight = (slug: string) => form.topics.find((t) => t.slug === slug)?.weight ?? 0;
  const setTopic = (slug: string, weight: number) =>
    set("topics", [
      ...form.topics.filter((t) => t.slug !== slug),
      ...(weight > 0 ? [{ slug, weight }] : []),
    ]);

  const serverMessage = describeError(save.error).message;
  const hasErrors = Object.keys(errors).length > 0;

  const text = (
    label: string,
    path: string,
    value: string,
    onChange: (v: string) => void,
    extra = {},
  ) => (
    <Field label={label} error={errors[path]}>
      {(p) => (
        <TextInput
          {...p}
          invalid={p["aria-invalid"]}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...extra}
        />
      )}
    </Field>
  );

  return (
    <form noValidate onSubmit={submit} className="space-y-6">
      <Panel title="Datos generales">
        <div className="grid gap-5 md:grid-cols-2">
          {text("Nombre completo", "fullName", form.fullName, (v) => {
            set("fullName", v);
            if (!slugTouched) setForm((f) => ({ ...f, fullName: v, slug: slugify(v) }));
          })}
          <Field
            label="Slug (dirección del perfil)"
            hint={`/terapeutas/${form.slug || "…"}`}
            error={errors.slug}
          >
            {(p) => (
              <TextInput
                {...p}
                invalid={p["aria-invalid"]}
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value);
                }}
              />
            )}
          </Field>
          <Field label="Género" error={errors.gender}>
            {(p) => (
              <Select
                {...p}
                value={form.gender}
                onChange={(e) => set("gender", e.target.value as TherapistInput["gender"])}
              >
                {THERAPIST_GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {GENDER_LABELS[g]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Años de experiencia" error={errors.yearsExperience}>
            {(p) => (
              <TextInput
                {...p}
                invalid={p["aria-invalid"]}
                type="number"
                min={0}
                max={60}
                value={form.yearsExperience}
                onChange={(e) => set("yearsExperience", Number(e.target.value))}
              />
            )}
          </Field>
        </div>
      </Panel>

      <Panel title="Perfil público (español e inglés)">
        <div className="grid gap-5 md:grid-cols-2">
          {text("Título (ES)", "title.es", form.title.es, (v) => setBilingual("title", "es", v))}
          {text("Title (EN)", "title.en", form.title.en, (v) => setBilingual("title", "en", v))}
          {text("Enfoque (ES)", "approach.es", form.approach.es, (v) =>
            setBilingual("approach", "es", v),
          )}
          {text("Approach (EN)", "approach.en", form.approach.en, (v) =>
            setBilingual("approach", "en", v),
          )}
          {(["es", "en"] as const).map((lang) => (
            <Field
              key={lang}
              label={lang === "es" ? "Biografía (ES)" : "Biography (EN)"}
              error={errors[`bio.${lang}`]}
            >
              {(p) => (
                <TextArea
                  {...p}
                  invalid={p["aria-invalid"]}
                  maxLength={2000}
                  value={form.bio[lang]}
                  onChange={(e) => setBilingual("bio", lang, e.target.value)}
                />
              )}
            </Field>
          ))}
        </div>
      </Panel>

      <Panel title="Atención">
        <div className="space-y-5">
          <ChipGroup
            legend="Grupos de edad"
            options={AGE_GROUPS.map((g) => ({
              value: g,
              label: `${AGE_GROUP_LABELS[g].es} (${AGE_GROUP_LABELS[g].range})`,
            }))}
            value={form.ageGroups ?? []}
            onChange={(v) => set("ageGroups", v)}
            error={errors.ageGroups}
          />
          <ChipGroup
            legend="Modalidades"
            options={MODALITIES.map((m) => ({ value: m, label: MODALITY_LABELS[m].es }))}
            value={form.modalities ?? []}
            onChange={(v) => set("modalities", v)}
            error={errors.modalities}
          />
          <ChipGroup
            legend="Idiomas de atención"
            options={[
              { value: "es", label: "Español" },
              { value: "en", label: "Inglés" },
            ]}
            value={form.languages ?? []}
            onChange={(v) => set("languages", v)}
            error={errors.languages}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Toggle
              label="Terapia de pareja"
              checked={form.offersCouples}
              onChange={(v) => set("offersCouples", v)}
            />
            <Toggle
              label="Supervisor/a clínico/a"
              checked={form.isSupervisor}
              onChange={(v) => set("isSupervisor", v)}
            />
            <Toggle
              label="Visible en el sitio"
              hint="Si se oculta, deja de aparecer y no recibe reservas."
              checked={form.isActive}
              onChange={(v) => set("isActive", v)}
            />
          </div>
        </div>
      </Panel>

      <Panel title="Temas que trabaja">
        <p className="mb-4 text-sm text-plum/70">
          La relevancia pondera el puntaje de «Encuentra TU terapeuta». Solo temas generales, nunca
          diagnósticos.
        </p>
        {errors.topics && (
          <p className="mb-3 text-sm font-semibold text-rose-700">{errors.topics}</p>
        )}
        {topics.isPending ? (
          <LoadingBlock className="h-40" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {topics.data?.map((topic) => (
              <Field key={topic.slug} label={topic.nameEs}>
                {(p) => (
                  <Select
                    {...p}
                    value={topicWeight(topic.slug)}
                    onChange={(e) => setTopic(topic.slug, Number(e.target.value))}
                  >
                    <option value={0}>No trabaja este tema</option>
                    <option value={1}>Relevancia baja</option>
                    <option value={2}>Relevancia media</option>
                    <option value={3}>Tema central</option>
                  </Select>
                )}
              </Field>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Avatar">
        <p className="mb-4 text-sm text-plum/70">
          Solo ilustraciones: el sitio no publica fotos de personas reales.
        </p>
        <fieldset>
          <legend className="sr-only">Avatar</legend>
          <div className="flex flex-wrap gap-3">
            {AVATAR_OPTIONS.map((url, i) => (
              <label
                key={url}
                className={`relative cursor-pointer rounded-full p-1 ring-2 transition has-[:focus-visible]:ring-plum ${
                  form.avatarUrl === url ? "ring-plum" : "ring-transparent hover:ring-lilac"
                }`}
              >
                <input
                  type="radio"
                  name="avatar"
                  className="sr-only"
                  checked={form.avatarUrl === url}
                  onChange={() => set("avatarUrl", url)}
                />
                <img
                  src={url}
                  alt={`Ilustración ${i + 1}`}
                  className="h-16 w-16 rounded-full bg-blush"
                />
              </label>
            ))}
          </div>
        </fieldset>
      </Panel>

      <div className="sticky bottom-0 -mx-4 space-y-3 border-t border-lilac/40 bg-blush/95 px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8">
        {saved && (
          <SuccessNotice>
            Cambios guardados. El sitio público se actualiza en menos de un minuto.
          </SuccessNotice>
        )}
        {(serverMessage || hasErrors) && (
          <FormAlert>{serverMessage ?? "Revisa los campos marcados."}</FormAlert>
        )}
        <Button type="submit" disabled={save.isPending}>
          <Save aria-hidden="true" className="h-4 w-4" />
          {save.isPending ? "Guardando…" : existing ? "Guardar cambios" : "Crear terapeuta"}
        </Button>
      </div>
    </form>
  );
}
