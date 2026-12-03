import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { getSupabase } from "@/integrations/supabase/client";
import { AuthLayout, AuthField } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in | MindAura AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Login,
});
function Login() {
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = getSupabase();
    if (!client)
      return setNotice("Account services are unavailable on this deployment.");
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email")).trim();
    setBusy(true);
    setNotice("");
    try {
      if (recovery) {
        await client.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/reset-password",
        });
        setNotice(
          "If the address can receive a reset link, check its inbox. Open the link in this browser.",
        );
      } else {
        const { error } = await client.auth.signInWithPassword({
          email,
          password: String(fields.get("password")),
        });
        if (error)
          setNotice(
            "Sign-in failed. Check your credentials and verify your email.",
          );
        else await navigate({ to: "/dashboard", search: { mood: undefined } });
      }
    } catch {
      setNotice("Account services could not be reached.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout title={recovery ? "Reset your password" : "Welcome back"}>
      <form className="grid gap-4" onSubmit={submit}>
        <AuthField
          name="email"
          label="Email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
        />
        {!recovery && (
          <AuthField
            label="Password"
            name="password"
            type="password"
            required
            maxLength={512}
            autoComplete="current-password"
          />
        )}
        <Button disabled={busy}>
          {busy ? "Working…" : recovery ? "Send recovery link" : "Sign in"}
        </Button>
      </form>
      <Button
        variant="ghost"
        onClick={() => {
          setRecovery(!recovery);
          setNotice("");
        }}
      >
        {recovery ? "Return to sign in" : "Forgot password?"}
      </Button>
      <p role="status" className="text-sm">
        {notice}
      </p>
      <p className="text-sm">
        New to MindAura?{" "}
        <Link to="/signup" className="underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
