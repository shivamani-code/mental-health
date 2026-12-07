import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";
import { Button } from "@/components/ui/button";
import { readingTime } from "@/lib/articles";
import { loadLibrary } from "@/lib/library-loader";

export const Route = createFileRoute("/blog")({
  head: () => ({
    meta: [
      { title: "Wellness library | MindAura AI" },
      {
        name: "description",
        content: "Browse guides on stress, sleep and everyday reflection.",
      },
    ],
  }),
  loader: loadLibrary,
  component: Library,
});

function Library() {
  const articles = Route.useLoaderData();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(0);
  const matching = articles.filter(
    (article) =>
      (!category || category === article.category) &&
      (article.title + " " + article.summary)
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  return (
    <ArticleLayout>
      <h1 className="section-heading">Wellness library</h1>
      <p className="text-muted-foreground">
        Short guides for everyday reflection and general education.
      </p>
      <div className="flex flex-wrap gap-3">
        <label className="grid gap-1">
          Search articles
          <input
            className="min-h-11 rounded-lg border bg-background px-3"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label className="grid gap-1">
          Category
          <select
            className="min-h-11 rounded-lg border bg-background px-3"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All categories</option>
            {Array.from(
              new Set(articles.map((article) => article.category)),
            ).map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {matching.length === 0
          ? "No articles match your filters."
          : `${matching.length} ${matching.length === 1 ? "article" : "articles"}`}
      </p>
      <ul className="space-y-4">
        {matching.slice(page * 2, page * 2 + 2).map((article) => (
          <li className="rounded-xl border bg-card p-5" key={article.slug}>
            <p className="text-sm text-muted-foreground">
              {article.category} · {readingTime(article.paragraphs)} min read
            </p>
            <h2 className="my-1 text-xl font-semibold">
              <Link
                className="underline"
                to="/article/$slug"
                params={{ slug: article.slug }}
              >
                {article.title}
              </Link>
            </h2>
            <p>{article.summary}</p>
          </li>
        ))}
      </ul>
      {matching.length > 2 && (
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={page === 0}
            onClick={() => setPage((n) => n - 1)}
          >
            Previous page
          </Button>
          <Button
            variant="outline"
            disabled={(page + 1) * 2 >= matching.length}
            onClick={() => setPage((n) => n + 1)}
          >
            Next page
          </Button>
        </div>
      )}
    </ArticleLayout>
  );
}
