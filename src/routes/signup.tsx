import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getSupabase } from "@/integrations/supabase/client";
import { AuthLayout, AuthField } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create an account | MindAura AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Signup,
});
function Signup() {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = getSupabase();
    if (!client)
      return setNotice("Account services are unavailable on this deployment.");
    const fields = new FormData(event.currentTarget);
    if (!fields.has("adult")) return;
    const email = String(fields.get("email")).trim();
    setBusy(true);
    setNotice("");
    try {
      const { error } = await client.auth.signUp({
        email,
        password: String(fields.get("password")),
        options: {
          data: { display_name: String(fields.get("name")).trim() },
          emailRedirectTo: window.location.origin + "/dashboard",
        },
      });
      setNotice(
        error
          ? "Could not start registration. Check the form and try again."
          : "Check your inbox for a verification link. Open the link in this browser to continue.",
      );
    } catch {
      setNotice("Account services could not be reached.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout title="Create an account">
      <form className="grid gap-4" onSubmit={submit}>
        <AuthField
          name="name"
          label="Display name"
          maxLength={60}
          autoComplete="nickname"
        />
        <AuthField
          name="email"
          label="Email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
        />
        <AuthField
          name="password"
          label="Password (at least 12 characters)"
          type="password"
          required
          minLength={12}
          maxLength={72}
          autoComplete="new-password"
        />
        <label className="flex items-center gap-2 text-sm">
          <input name="adult" type="checkbox" required /> I am at least 18.
        </label>
        <p className="text-sm">
          Read the{" "}
          <Link className="underline" to="/terms">
            terms
          </Link>{" "}
          and{" "}
          <Link className="underline" to="/privacy">
            privacy information
          </Link>{" "}
          before creating an account.
        </p>
        <Button disabled={busy}>{busy ? "Creating…" : "Create account"}</Button>
      </form>
      <p role="status" className="text-sm">
        {notice}
      </p>
      <Link to="/login" className="underline">
        Already have an account?
      </Link>
    </AuthLayout>
  );
}
