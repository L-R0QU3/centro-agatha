import { ArrowLeft, CalendarHeart, Clock, Compass, FileX } from "lucide-react";
import Markdown from "react-markdown";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { ButtonLink, Container, DemoBadge, Tag } from "../components/ui";
import { ErrorBlock, LoadingBlock } from "../components/ui/QueryState";
import { ApiRequestError } from "../lib/api";
import { formatShortDate } from "../lib/format";
import { useBlogPost } from "../lib/queries";
import { useLanguage } from "../lib/useLanguage";

export default function BlogPostPage() {
  const { slug = "" } = useParams();
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const { data: post, isPending, isError, error, refetch } = useBlogPost(slug);

  const back = (
    <Link
      to="/blog"
      className="inline-flex items-center gap-2 font-semibold text-plum/80 hover:text-plum"
    >
      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
      {t("blog.back")}
    </Link>
  );

  if (isPending) {
    return (
      <Container className="max-w-3xl py-14">
        {back}
        <LoadingBlock className="mt-8 h-96" />
      </Container>
    );
  }

  if (isError) {
    const notFound = error instanceof ApiRequestError && error.status === 404;
    return (
      <Container className="max-w-3xl py-14">
        {back}
        <div className="mt-8">
          {notFound ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-14 text-center shadow-soft">
              <title>{t("meta.notFoundTitle")}</title>
              <FileX aria-hidden="true" className="h-10 w-10 text-lilac-deep" />
              <h1 className="text-3xl">{t("blog.notFoundTitle")}</h1>
            </div>
          ) : (
            <ErrorBlock onRetry={() => void refetch()} />
          )}
        </div>
      </Container>
    );
  }

  return (
    <article className="py-14">
      <title>{`${post.title} · Centro Agatha`}</title>
      <Container className="max-w-3xl">
        {back}
        <header className="mt-8">
          <div className="flex flex-wrap items-center gap-2">
            {post.category && (
              <Tag>{lang === "en" ? post.category.nameEn : post.category.nameEs}</Tag>
            )}
            {post.isDemo && <DemoBadge />}
          </div>
          <h1 className="mt-4 text-4xl leading-tight sm:text-5xl">{post.title}</h1>
          <p className="mt-4 text-lg text-plum/80">{post.excerpt}</p>
          <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-plum/70">
            {post.author && (
              <span>
                {t("blog.by")}{" "}
                <Link to={`/terapeutas/${post.author.slug}`} className="font-semibold underline">
                  Ps. {post.author.fullName}
                </Link>
              </span>
            )}
            <time dateTime={post.publishedAt}>{formatShortDate(post.publishedAt, lang)}</time>
            <span className="flex items-center gap-1">
              <Clock aria-hidden="true" className="h-3.5 w-3.5" />
              {t("blog.minutes", { count: post.readingMinutes })}
            </span>
          </p>
        </header>

        <div className="prose-agatha mt-10 rounded-3xl bg-white p-6 shadow-soft sm:p-10">
          {/* react-markdown no interpreta HTML incrustado: el contenido no puede inyectar scripts */}
          <Markdown>{post.contentMd}</Markdown>
        </div>

        <aside className="mt-10 rounded-3xl bg-plum p-8 text-white">
          <h2 className="text-2xl">{t("blog.ctaTitle")}</h2>
          <p className="mt-2 text-white/85">{t("blog.ctaText")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <ButtonLink to="/encuentra-tu-terapeuta" variant="secondary">
              <Compass aria-hidden="true" className="h-4 w-4" />
              {t("nav.match")}
            </ButtonLink>
            <ButtonLink to="/agenda" className="bg-white/10 ring-1 ring-white/40 hover:bg-white/20">
              <CalendarHeart aria-hidden="true" className="h-4 w-4" />
              {t("nav.book")}
            </ButtonLink>
          </div>
        </aside>
      </Container>
    </article>
  );
}
