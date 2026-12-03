import { lazy, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import { useSession } from "@/integrations/supabase/session";
import { Card } from "@/components/ui/card";

const Conversation = lazy(() => import("@/components/conversation"));

export function ChatSection({ embedded = false }: { embedded?: boolean }) {
  const { session, status } = useSession();
  return (
    <section
      id="chat"
      aria-labelledby="chat-heading"
      className={embedded ? "mt-6" : "page-section"}
    >
      <div className={embedded ? "" : "section-inner"}>
        <h2 id="chat-heading" className="section-heading">
          Talk with Aura
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Reflect with an AI wellness companion. For urgent help, use the{" "}
          <Link to="/" hash="emergency" className="underline">
            emergency resources
          </Link>
          .
        </p>
        {session?.user.email_confirmed_at ? (
          <Suspense
            fallback={
              <Card className="mt-5 p-5" role="status">
                Loading Aura chat…
              </Card>
            }
          >
            <Conversation
              key={session.user.id}
              userId={session.user.id}
              token={session.access_token}
            />
          </Suspense>
        ) : (
          <Card className="mt-5 p-5">
            {status === "unavailable" ? (
              "Account services are unavailable on this deployment."
            ) : status === "loading" ? (
              "Checking account availability…"
            ) : (
              <p>
                <Link to="/login" className="font-semibold underline">
                  Sign in
                </Link>{" "}
                with a verified email to start a conversation.
              </p>
            )}
          </Card>
        )}
      </div>
    </section>
  );
}
