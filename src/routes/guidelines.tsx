import { createFileRoute, Link } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";

export const Route = createFileRoute("/guidelines")({
  head: () => ({
    meta: [
      { title: "Community guidelines | MindAura AI" },
      {
        name: "description",
        content:
          "Community participation is currently closed. A future community will require age eligibility, moderation and safety procedures before launch.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <ArticleLayout>
      <h1 className="section-heading">Community guidelines</h1>
      <p>
        Community participation is currently closed. A future community will
        require age eligibility, moderation and safety procedures before launch.
      </p>
      <p>
        Share only what you are comfortable making public. Respect other
        members’ privacy. Harassment, exploitation, unsafe medical instructions
        and encouragement of harm have no place here.
      </p>
      <p>
        Community posts must never be used as a way to request emergency
        assistance.
      </p>
      <Link to="/" hash="contact" className="underline">
        Contact MindAura
      </Link>
    </ArticleLayout>
  );
}
