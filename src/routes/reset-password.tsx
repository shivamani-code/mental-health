import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getSupabase } from "@/integrations/supabase/client";
import { AuthLayout, AuthField } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password | MindAura AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});
function Reset() {
  const [authorized, setAuthorized] = useState(false);
  const [notice, setNotice] = useState("Checking your recovery link…");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const client = getSupabase();
    if (!client) {
      setNotice("Account services are unavailable on this deployment.");
      return;
    }
    let recovered = false;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        recovered = true;
        setAuthorized(true);
        setNotice("");
      } else if (event === "INITIAL_SESSION" && !recovered)
        setNotice(
          "Open a valid recovery link from your email in this browser.",
        );
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = getSupabase();
    if (!authorized || !client || busy) return;
    setBusy(true);
    try {
      const { error } = await client.auth.updateUser({
        password: String(new FormData(event.currentTarget).get("password")),
      });
      if (error)
        setNotice(
          "Could not change the password. Check the password requirements and try again.",
        );
      else {
        await client.auth.signOut();
        setAuthorized(false);
        setNotice("Password updated. Sign in with your new password.");
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout title="Set a new password">
      {authorized && (
        <form className="grid gap-4" onSubmit={submit}>
          <AuthField
            name="password"
            label="New password (at least 12 characters)"
            type="password"
            minLength={12}
            maxLength={72}
            required
            autoComplete="new-password"
          />
          <Button disabled={busy}>Update password</Button>
        </form>
      )}
      <p role="status">{notice}</p>
      <Link to="/login" className="underline">
        Return to sign in
      </Link>
    </AuthLayout>
  );
}
