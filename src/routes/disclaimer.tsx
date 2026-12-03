import { createFileRoute, Link } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";

export const Route = createFileRoute("/disclaimer")({
  head: () => ({
    meta: [
      { title: "AI and medical disclaimer | MindAura AI" },
      {
        name: "description",
        content:
          "Aura is an AI wellness companion. It can misunderstand you and give inaccurate or incomplete replies. Use a qualified professional for diagnosis, treatment, and medication advice.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <ArticleLayout>
      <h1 className="section-heading">AI and medical disclaimer</h1>
      <p>
        Aura is an AI wellness companion. It can misunderstand you and give
        inaccurate or incomplete replies. Use a qualified professional for
        diagnosis, treatment, and medication advice.
      </p>
      <p>
        Check-in charts summarize what you reported. They provide no diagnosis
        or prediction. If you need immediate help, use the urgent support link
        below.
      </p>
      <Link to="/" hash="emergency" className="underline">
        Urgent support
      </Link>
    </ArticleLayout>
  );
}
