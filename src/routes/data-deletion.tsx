import { createFileRoute, Link } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";

export const Route = createFileRoute("/data-deletion")({
  head: () => ({
    meta: [
      { title: "Data deletion | MindAura AI" },
      {
        name: "description",
        content:
          "You can delete individual check-ins and conversations where you view them. Account settings let you delete all check-ins or saved conversations and export your application records.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <ArticleLayout>
      <h1 className="section-heading">Data deletion</h1>
      <p>
        You can delete individual check-ins and conversations where you view
        them. Account settings let you delete all check-ins or saved
        conversations and export your application records.
      </p>
      <p>
        To delete the entire account, sign in and confirm with your current
        password. Account deletion removes active application records linked to
        the account. Backup and external provider copies follow the deployed
        service’s retention settings.
      </p>
      <p>
        Withdraw AI consent in account settings to prevent future requests to
        the AI provider. You can also turn off new conversation storage without
        removing existing history.
      </p>
      <Link to="/account" className="underline">
        Account settings
      </Link>
    </ArticleLayout>
  );
}
