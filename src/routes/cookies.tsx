import { createFileRoute, Link } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { title: "Cookies and browser storage | MindAura AI" },
      {
        name: "description",
        content:
          "MindAura uses browser storage for account sessions, your theme and reminder delivery records. This build contains no advertising trackers or analytics.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <ArticleLayout>
      <h1 className="section-heading">Cookies and browser storage</h1>
      <p>
        MindAura uses browser storage for account sessions, your theme and
        reminder delivery records. This build contains no advertising trackers
        or analytics.
      </p>
      <p>
        Sign out before sharing a device. You can clear browser storage from
        your browser settings. Server records remain in your account until you
        delete them.
      </p>
      <Link to="/account" className="underline">
        Account settings
      </Link>
    </ArticleLayout>
  );
}
