import {
  type AdminPost,
  type PostInput,
  postInputSchema,
  readingMinutes,
} from "@centro-agatha/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, Eye, PenLine, Save, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import Markdown from "react-markdown";
import { Link, useNavigate, useParams } from "react-router";
import { Field, FormAlert, Select, TextArea, TextInput } from "../../components/forms";
import { Button } from "../../components/ui";
import { ErrorBlock, LoadingBlock } from "../../components/ui/QueryState";
import { adminApi } from "../api";
import { describeError, type PathErrors, pathErrors } from "../errors";
import { formatDate } from "../format";
import { adminKeys } from "../hooks";
import { AdminPage, ConfirmDialog, Panel, SuccessNotice } from "../ui";

const EMPTY: PostInput = {
  slug: "",
  title: "",
  excerpt: "",
  contentMd: "",
  categorySlug: null,
  authorTherapistId: null,
  status: "draft",
};

const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

export default function PostEditPage() {
  const { id } = useParams();
  const post = useQuery({
    queryKey: adminKeys.post(id ?? "nuevo"),
    queryFn: ({ signal }) => adminApi.post(id!, signal),
    enabled: Boolean(id),
  });
  if (id && post.isPending) return <LoadingBlock className="h-96" />;
  if (id && post.isError) return <ErrorBlock onRetry={() => void post.refetch()} />;
  return <PostEditor key={id ?? "nuevo"} existing={post.data} />;
}

function PostEditor({ existing }: { existing?: AdminPost }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<PostInput>(existing?.data ?? EMPTY);
  const [slugTouched, setSlugTouched] = useState(Boolean(existing));
  const [view, setView] = useState<"write" | "preview">("write");
  const [errors, setErrors] = useState<PathErrors>({});
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const categories = useQuery({
    queryKey: adminKeys.categories,
    queryFn: ({ signal }) => adminApi.categories(signal),
  });
  const therapists = useQuery({
    queryKey: adminKeys.therapists,
    queryFn: ({ signal }) => adminApi.therapists(signal),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.posts });
    void queryClient.invalidateQueries({ queryKey: adminKeys.categories });
    void queryClient.invalidateQueries({ queryKey: adminKeys.dashboard });
    void queryClient.invalidateQueries({ queryKey: ["blog-posts"] });
    void queryClient.invalidateQueries({ queryKey: ["blog-post"] });
  };

  const save = useMutation({
    mutationFn: (input: PostInput) =>
      existing ? adminApi.updatePost(existing.id, input) : adminApi.createPost(input),
    onSuccess: (result) => {
      queryClient.setQueryData(adminKeys.post(result.id), result);
      invalidate();
      if (existing) {
        setForm(result.data);
        setSaved(true);
      } else {
        void navigate(`/admin/blog/${result.id}`, { replace: true });
      }
    },
    onError: (error) => setErrors(describeError(error).fields),
  });
  const remove = useMutation({
    mutationFn: () => adminApi.deletePost(existing!.id),
    onSuccess: () => {
      invalidate();
      void navigate("/admin/blog", { replace: true });
    },
  });

  const set = <K extends keyof PostInput>(key: K, value: PostInput[K]) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.reset();
    const parsed = postInputSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(pathErrors(parsed.error.issues));
      setView("write");
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  const message = describeError(save.error).message;
  const hasErrors = Object.keys(errors).length > 0;
  const isPublished = existing?.data.status === "published";

  return (
    <AdminPage
      title={existing ? "Editar artículo" : "Nuevo artículo"}
      description={
        existing?.publishedAt
          ? `Publicado el ${formatDate(existing.publishedAt)}${existing.isDemo ? " · contenido de demostración" : ""}`
          : "Se guarda como borrador hasta que lo publiques."
      }
      actions={
        <>
          {isPublished && (
            <a
              href={`/blog/${existing.data.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold hover:underline"
            >
              <ExternalLink aria-hidden="true" className="h-4 w-4" />
              Ver en el sitio
            </a>
          )}
          <Link
            to="/admin/blog"
            className="inline-flex items-center gap-1 font-semibold hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Volver
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={submit} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Panel>
            <div className="space-y-5">
              <Field label="Título" error={errors.title}>
                {(p) => (
                  <TextInput
                    {...p}
                    invalid={p["aria-invalid"]}
                    maxLength={160}
                    value={form.title}
                    onChange={(e) => {
                      set("title", e.target.value);
                      if (!slugTouched)
                        setForm((f) => ({
                          ...f,
                          title: e.target.value,
                          slug: slugify(e.target.value),
                        }));
                    }}
                  />
                )}
              </Field>
              <Field
                label="Resumen"
                hint="Aparece en el listado del blog (máx. 300 caracteres)."
                error={errors.excerpt}
              >
                {(p) => (
                  <TextInput
                    {...p}
                    invalid={p["aria-invalid"]}
                    maxLength={300}
                    value={form.excerpt}
                    onChange={(e) => set("excerpt", e.target.value)}
                  />
                )}
              </Field>
            </div>
          </Panel>

          <Panel
            title="Contenido"
            actions={
              <div
                role="tablist"
                aria-label="Modo del editor"
                className="flex gap-1 rounded-full bg-blush p-1"
              >
                {(
                  [
                    ["write", "Escribir", PenLine],
                    ["preview", "Vista previa", Eye],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={view === value}
                    onClick={() => setView(value)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${
                      view === value ? "bg-plum text-white" : "hover:bg-white"
                    }`}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
            }
          >
            {view === "write" ? (
              <Field
                label="Texto en Markdown"
                hint="## para subtítulos, **negrita**, - listas, [texto](enlace). El HTML no se interpreta."
                error={errors.contentMd}
              >
                {(p) => (
                  <TextArea
                    {...p}
                    invalid={p["aria-invalid"]}
                    rows={18}
                    spellCheck
                    value={form.contentMd}
                    onChange={(e) => set("contentMd", e.target.value)}
                  />
                )}
              </Field>
            ) : (
              <div
                className="prose-agatha min-h-72 rounded-xl ring-1 ring-lilac/50 p-5"
                aria-live="polite"
              >
                {form.contentMd.trim() ? (
                  <Markdown>{form.contentMd}</Markdown>
                ) : (
                  <p className="text-plum/60">Nada que mostrar todavía.</p>
                )}
              </div>
            )}
            <p className="mt-2 text-sm text-plum/65">
              {readingMinutes(form.contentMd)} min de lectura estimados
            </p>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Publicación">
            <div className="space-y-4">
              <Field label="Estado">
                {(p) => (
                  <Select
                    {...p}
                    value={form.status}
                    onChange={(e) => set("status", e.target.value as PostInput["status"])}
                  >
                    <option value="draft">Borrador (no visible)</option>
                    <option value="published">Publicado</option>
                  </Select>
                )}
              </Field>
              <Field label="Categoría" error={errors.categorySlug}>
                {(p) => (
                  <Select
                    {...p}
                    value={form.categorySlug ?? ""}
                    onChange={(e) => set("categorySlug", e.target.value || null)}
                  >
                    <option value="">Sin categoría</option>
                    {categories.data?.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.nameEs}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Autor/a" error={errors.authorTherapistId}>
                {(p) => (
                  <Select
                    {...p}
                    value={form.authorTherapistId ?? ""}
                    onChange={(e) => set("authorTherapistId", e.target.value || null)}
                  >
                    <option value="">Equipo Centro Agatha</option>
                    {therapists.data?.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Slug" hint={`/blog/${form.slug || "…"}`} error={errors.slug}>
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
              {saved && <SuccessNotice>Artículo guardado.</SuccessNotice>}
              {(message || hasErrors) && (
                <FormAlert>{message ?? "Revisa los campos marcados."}</FormAlert>
              )}
              <Button type="submit" className="w-full" disabled={save.isPending}>
                <Save aria-hidden="true" className="h-4 w-4" />
                {save.isPending ? "Guardando…" : "Guardar"}
              </Button>
              {existing && (
                <Button
                  variant="ghost"
                  className="w-full text-rose-800"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                  Eliminar artículo
                </Button>
              )}
            </div>
          </Panel>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar artículo"
        confirmLabel="Eliminar"
        danger
        busy={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
      >
        <p>Se eliminará «{form.title}» de forma permanente.</p>
      </ConfirmDialog>
    </AdminPage>
  );
}
