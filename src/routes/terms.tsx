import { createFileRoute, Link } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of service | MindAura AI" },
      {
        name: "description",
        content:
          "MindAura provides general wellness tools for adults. Use it for personal reflection and educational material. Keep your account credentials private.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <ArticleLayout>
      <h1 className="section-heading">Terms of service</h1>
      <p>
        MindAura provides general wellness tools for adults. Use it for personal
        reflection and educational material. Keep your account credentials
        private.
      </p>
      <p>
        Do not use the service to harass others, submit private information
        about other people, or seek an emergency response. Service availability
        depends on the deployment and its providers.
      </p>
      <p>
        Use the contact form for product issues or for questions about your
        account.
      </p>
      <Link to="/" hash="contact" className="underline">
        Contact MindAura
      </Link>
    </ArticleLayout>
  );
}
