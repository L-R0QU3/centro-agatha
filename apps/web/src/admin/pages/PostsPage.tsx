import { type AdminCategory, type CategoryInput, categoryInputSchema } from "@centro-agatha/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { Field, FormAlert, TextInput } from "../../components/forms";
import { Button, ButtonLink } from "../../components/ui";
import { ErrorBlock, LoadingBlock } from "../../components/ui/QueryState";
import { adminApi } from "../api";
import { describeError, type PathErrors, pathErrors } from "../errors";
import { formatDate } from "../format";
import { adminKeys } from "../hooks";
import { AdminPage, ConfirmDialog, EmptyState, Panel } from "../ui";

export default function PostsPage() {
  const posts = useQuery({
    queryKey: adminKeys.posts,
    queryFn: ({ signal }) => adminApi.posts(signal),
  });

  return (
    <AdminPage
      title="Blog"
      description="Artículos y categorías del blog público."
      actions={
        <ButtonLink to="/admin/blog/nuevo">
          <Plus aria-hidden="true" className="h-4 w-4" />
          Nuevo artículo
        </ButtonLink>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          {posts.isPending ? (
            <LoadingBlock className="h-96" />
          ) : posts.isError ? (
            <ErrorBlock onRetry={() => void posts.refetch()} />
          ) : posts.data.length === 0 ? (
            <EmptyState>Aún no hay artículos.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {posts.data.map((p) => (
                <li key={p.id}>
                  <Link
                    to={`/admin/blog/${p.id}`}
                    className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-soft transition hover:shadow-lift"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${
                            p.status === "published"
                              ? "bg-emerald-100 text-emerald-900 ring-emerald-300"
                              : "bg-amber-100 text-amber-900 ring-amber-300"
                          }`}
                        >
                          {p.status === "published" ? "Publicado" : "Borrador"}
                        </span>
                        {p.isDemo && (
                          <span className="rounded-full bg-lilac-soft px-2 py-0.5 text-xs font-semibold">
                            Demo
                          </span>
                        )}
                        {p.category && <span className="text-xs text-plum/65">{p.category}</span>}
                      </span>
                      <span className="mt-1 block font-semibold">{p.title}</span>
                      <span className="text-sm text-plum/65">
                        {p.author ? `${p.author} · ` : ""}
                        {p.publishedAt
                          ? `Publicado el ${formatDate(p.publishedAt)}`
                          : `Editado el ${formatDate(p.updatedAt)}`}
                      </span>
                    </span>
                    <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-lilac-deep" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <CategoriesPanel />
      </div>
    </AdminPage>
  );
}

const EMPTY_CATEGORY: CategoryInput = { slug: "", nameEs: "", nameEn: "" };

function CategoriesPanel() {
  const queryClient = useQueryClient();
  const categories = useQuery({
    queryKey: adminKeys.categories,
    queryFn: ({ signal }) => adminApi.categories(signal),
  });
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [form, setForm] = useState<CategoryInput>(EMPTY_CATEGORY);
  const [errors, setErrors] = useState<PathErrors>({});
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.categories });
    void queryClient.invalidateQueries({ queryKey: adminKeys.posts });
    void queryClient.invalidateQueries({ queryKey: ["blog-categories"] });
  };
  const save = useMutation({
    mutationFn: (input: CategoryInput) => adminApi.saveCategory(input, editing?.id),
    onSuccess: () => {
      setEditing(null);
      setForm(EMPTY_CATEGORY);
      refresh();
    },
    onError: (error) => setErrors(describeError(error).fields),
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteCategory(id),
    onSuccess: () => {
      setDeleting(null);
      refresh();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.reset();
    const parsed = categoryInputSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(pathErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  return (
    <Panel title="Categorías" className="h-fit">
      {categories.isPending ? (
        <LoadingBlock className="h-32" />
      ) : (
        <ul className="mb-5 divide-y divide-lilac/30">
          {categories.data?.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{c.nameEs}</span>
                <span className="text-xs text-plum/65">
                  {c.nameEn} · {c.postCount} {c.postCount === 1 ? "artículo" : "artículos"}
                </span>
              </span>
              <button
                type="button"
                className="rounded-lg p-1.5 hover:bg-blush"
                onClick={() => {
                  setEditing(c);
                  setForm({ slug: c.slug, nameEs: c.nameEs, nameEn: c.nameEn });
                  setErrors({});
                }}
              >
                <Pencil aria-hidden="true" className="h-4 w-4" />
                <span className="sr-only">Editar {c.nameEs}</span>
              </button>
              <button
                type="button"
                className="rounded-lg p-1.5 text-rose-800 hover:bg-rose-50"
                onClick={() => setDeleting(c)}
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                <span className="sr-only">Eliminar {c.nameEs}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <form noValidate onSubmit={submit} className="space-y-3 rounded-xl bg-blush/60 p-4">
        <p className="font-semibold">
          {editing ? `Editar «${editing.nameEs}»` : "Nueva categoría"}
        </p>
        <Field label="Nombre (ES)" error={errors.nameEs}>
          {(p) => (
            <TextInput
              {...p}
              invalid={p["aria-invalid"]}
              value={form.nameEs}
              onChange={(e) => setForm({ ...form, nameEs: e.target.value })}
            />
          )}
        </Field>
        <Field label="Name (EN)" error={errors.nameEn}>
          {(p) => (
            <TextInput
              {...p}
              invalid={p["aria-invalid"]}
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            />
          )}
        </Field>
        <Field label="Slug" error={errors.slug}>
          {(p) => (
            <TextInput
              {...p}
              invalid={p["aria-invalid"]}
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
          )}
        </Field>
        {describeError(save.error).message && (
          <FormAlert>{describeError(save.error).message}</FormAlert>
        )}
        <div className="flex gap-2">
          <Button type="submit" className="px-4 py-2 text-sm" disabled={save.isPending}>
            {editing ? "Guardar" : "Agregar"}
          </Button>
          {editing && (
            <Button
              variant="ghost"
              className="px-2 py-2 text-sm"
              onClick={() => {
                setEditing(null);
                setForm(EMPTY_CATEGORY);
                setErrors({});
              }}
            >
              Cancelar
            </Button>
          )}
        </div>
      </form>
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar categoría"
        confirmLabel="Eliminar"
        danger
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      >
        {deleting && (
          <p>
            Se eliminará «{deleting.nameEs}». Sus {deleting.postCount} artículos quedarán sin
            categoría; no se borran.
          </p>
        )}
      </ConfirmDialog>
    </Panel>
  );
}
