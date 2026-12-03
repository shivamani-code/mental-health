import { Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { articles, readingTime } from "@/lib/articles";

export function Blog() {
  return (
    <section id="blog" className="page-section">
      <div className="section-inner">
        <h2 className="section-heading">Wellness library</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {articles.map((article) => (
            <Card key={article.slug} className="min-w-0 p-5">
              <p className="text-sm text-muted-foreground">
                {article.category} · {readingTime(article.paragraphs)} min read
              </p>
              <h3 className="text-xl font-semibold">
                <Link
                  to="/article/$slug"
                  params={{ slug: article.slug }}
                  className="underline"
                >
                  {article.title}
                </Link>
              </h3>
              <p>{article.summary}</p>
            </Card>
          ))}
        </div>
        <Link to="/blog" className="mt-5 inline-block font-semibold underline">
          Browse the library
        </Link>
      </div>
    </section>
  );
}
