import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";
import { readingTime } from "@/lib/articles";
import { loadLibrary } from "@/lib/library-loader";

export const Route = createFileRoute("/article/$slug")({
  loader: async ({ params }) => {
    const articles = await loadLibrary();
    const article = articles.find((item) => item.slug === params.slug);
    if (!article) throw notFound();
    return {
      article,
      related: articles
        .filter((item) => item.slug !== article.slug)
        .sort(
          (a, b) =>
            Number(b.category === article.category) -
            Number(a.category === article.category),
        )
        .slice(0, 3),
    };
  },
  head: ({ loaderData }) =>
    loaderData
      ? {
          meta: [
            { title: loaderData.article.title + " | MindAura AI" },
            { name: "description", content: loaderData.article.summary },
            { property: "og:title", content: loaderData.article.title },
            { property: "og:description", content: loaderData.article.summary },
          ],
        }
      : {},
  component: Article,
});

function Article() {
  const { article, related } = Route.useLoaderData();
  return (
    <ArticleLayout>
      <Link to="/blog" className="underline">
        Back to the library
      </Link>
      <p className="text-sm text-muted-foreground">
        {article.category} · {readingTime(article.paragraphs)} min read
      </p>
      <h1 className="section-heading">{article.title}</h1>
      <article className="max-w-prose space-y-4 leading-relaxed">
        {article.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p className="text-sm text-muted-foreground">
          General wellness education. Contact a qualified professional for
          individual medical advice.
        </p>
        <p className="text-sm">
          Source{" "}
          <a className="underline" href={article.url}>
            {article.source}
          </a>
        </p>
      </article>
      <h2 className="text-xl font-semibold">Related reading</h2>
      <ul className="space-y-2">
        {related.map((item) => (
          <li key={item.slug}>
            <Link
              className="underline"
              to="/article/$slug"
              params={{ slug: item.slug }}
            >
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </ArticleLayout>
  );
}
