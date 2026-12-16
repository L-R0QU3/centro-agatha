import { ArrowLeft, ArrowRight, Clock, Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { Blob, Container, DemoBadge, Reveal, Tag } from "../components/ui";
import { ErrorBlock, LoadingBlock } from "../components/ui/QueryState";
import { formatShortDate } from "../lib/format";
import { useBlogCategories, useBlogPosts } from "../lib/queries";
import { useLanguage } from "../lib/useLanguage";

export default function BlogPage() {
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const [params, setParams] = useSearchParams();
  const category = params.get("categoria") ?? undefined;
  const page = Math.max(1, Number(params.get("pagina")) || 1);

  const categories = useBlogCategories();
  const posts = useBlogPosts(category, page);

  const go = (next: { categoria?: string; pagina?: number }) => {
    const search = new URLSearchParams();
    if (next.categoria) search.set("categoria", next.categoria);
    if (next.pagina && next.pagina > 1) search.set("pagina", String(next.pagina));
    setParams(search);
  };

  const chip = (active: boolean) =>
    `rounded-full px-4 py-2 text-sm font-semibold transition ${
      active ? "bg-plum text-white" : "bg-white ring-1 ring-lilac/70 hover:ring-plum"
    }`;

  return (
    <>
      <title>{t("meta.blogTitle")}</title>
      <section className="relative overflow-clip py-14">
        <Blob
          className="pointer-events-none absolute -top-32 -right-40 hidden w-[520px] text-lilac/50 md:block"
          variant={2}
        />
        <Container className="relative">
          <h1 className="text-5xl sm:text-6xl">{t("blog.title")}</h1>
          <p className="mt-4 max-w-2xl text-lg">{t("blog.intro")}</p>
          {lang === "en" && (
            <p className="mt-3 flex items-center gap-2 text-sm text-plum/75">
              <Languages aria-hidden="true" className="h-4 w-4" />
              {t("blog.onlySpanish")}
            </p>
          )}

          <nav aria-label={t("blog.title")} className="mt-8 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={!category}
              className={chip(!category)}
              onClick={() => go({})}
            >
              {t("blog.all")}
            </button>
            {categories.data?.map((c) => (
              <button
                key={c.slug}
                type="button"
                aria-pressed={category === c.slug}
                className={chip(category === c.slug)}
                onClick={() => go({ categoria: c.slug })}
              >
                {lang === "en" ? c.nameEn : c.nameEs}{" "}
                <span className="opacity-70">({c.postCount})</span>
              </button>
            ))}
          </nav>

          <div className="mt-8" aria-live="polite">
            {posts.isPending ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }, (_, i) => (
                  <LoadingBlock key={i} className="h-72" />
                ))}
              </div>
            ) : posts.isError ? (
              <ErrorBlock onRetry={() => void posts.refetch()} />
            ) : posts.data.items.length === 0 ? (
              <p className="rounded-2xl bg-white px-6 py-10 text-center shadow-soft">
                {t("blog.empty")}
              </p>
            ) : (
              <>
                <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {posts.data.items.map((post, i) => (
                    <li key={post.slug}>
                      <Reveal delay={i * 0.05} className="h-full">
                        <article className="group relative flex h-full flex-col rounded-3xl bg-white p-6 shadow-soft transition hover:shadow-lift motion-safe:hover:-translate-y-1">
                          <div className="flex items-center justify-between gap-2">
                            {post.category && (
                              <Tag>
                                {lang === "en" ? post.category.nameEn : post.category.nameEs}
                              </Tag>
                            )}
                            {post.isDemo && <DemoBadge />}
                          </div>
                          <h2 className="mt-4 text-2xl leading-snug">{post.title}</h2>
                          <p className="mt-3 text-plum/80">{post.excerpt}</p>
                          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-plum/65">
                            <time dateTime={post.publishedAt}>
                              {formatShortDate(post.publishedAt, lang)}
                            </time>
                            <span className="flex items-center gap-1">
                              <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                              {t("blog.minutes", { count: post.readingMinutes })}
                            </span>
                          </p>
                          <Link
                            to={`/blog/${post.slug}`}
                            className="mt-auto inline-flex items-center gap-2 pt-5 font-semibold after:absolute after:inset-0 after:rounded-3xl group-hover:underline"
                          >
                            {t("blog.readMore")}
                            <span className="sr-only">: {post.title}</span>
                            <ArrowRight aria-hidden="true" className="h-4 w-4" />
                          </Link>
                        </article>
                      </Reveal>
                    </li>
                  ))}
                </ul>

                {posts.data.totalPages > 1 && (
                  <nav
                    className="mt-10 flex items-center justify-center gap-4"
                    aria-label={t("blog.page", { page, total: posts.data.totalPages })}
                  >
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => go({ categoria: category, pagina: page - 1 })}
                      className="inline-flex items-center gap-1 rounded-xl px-4 py-2 font-semibold ring-1 ring-lilac/70 disabled:opacity-40"
                    >
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                      {t("blog.next")}
                    </button>
                    <span className="text-sm text-plum/70">
                      {t("blog.page", { page, total: posts.data.totalPages })}
                    </span>
                    <button
                      type="button"
                      disabled={page >= posts.data.totalPages}
                      onClick={() => go({ categoria: category, pagina: page + 1 })}
                      className="inline-flex items-center gap-1 rounded-xl px-4 py-2 font-semibold ring-1 ring-lilac/70 disabled:opacity-40"
                    >
                      {t("blog.previous")}
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        </Container>
      </section>
    </>
  );
}
