import { createFileRoute, Link } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy information | MindAura AI" },
      {
        name: "description",
        content:
          "MindAura stores your account email with its authentication provider. Check-ins and optional notes are stored in your account only after you enable check-in storage. Chat history starts off and can be enabled separately. The application does not send check-ins to Aura.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <ArticleLayout>
      <h1 className="section-heading">Privacy information</h1>
      <p>
        MindAura stores your account email with its authentication provider.
        Check-ins and optional notes are stored in your account only after you
        enable check-in storage. Chat history starts off and can be enabled
        separately. The application does not send check-ins to Aura.
      </p>
      <p>
        If you consent to AI processing, the AI gateway receives your message
        and recent conversation context for safety review and reply generation.
        Browser dictation can send audio to your browser’s speech service.
        Review the provider details for the deployed service before using either
        feature.
      </p>
      <p>
        Account settings let you withdraw consent, download records, and request
        deletion. Contact submissions are visible to authorized inbox operators
        and are stored with your account.
      </p>
      <Link to="/account" className="underline">
        Account settings
      </Link>
    </ArticleLayout>
  );
}
