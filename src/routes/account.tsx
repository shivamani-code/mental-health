import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArticleLayout } from "@/components/article-layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AuthField } from "@/components/auth-layout";
import { getSupabase } from "@/integrations/supabase/client";
import { useSession } from "@/integrations/supabase/session";
import type { Preferences } from "@/integrations/supabase/types";
import { loadPreferences, savePreferences } from "@/lib/preferences";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Account settings | MindAura AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Account,
});

type DataTable = "conversations" | "checkins" | "contact_messages";
const tables = {
  conversations: "id",
  checkins: "day",
  contact_messages: "id",
} as const;

function Account() {
  const { session, status } = useSession();
  return (
    <ArticleLayout>
      <h1 className="section-heading">Account settings</h1>
      {session ? (
        <Settings key={session.user.id} session={session} />
      ) : (
        <Card className="p-5">
          {status === "unavailable" ? (
            "Account services are unavailable on this deployment."
          ) : status === "loading" ? (
            "Checking your session…"
          ) : (
            <p>
              <Link to="/login" className="underline">
                Sign in
              </Link>{" "}
              to manage your account.
            </p>
          )}
        </Card>
      )}
    </ArticleLayout>
  );
}

function Settings({ session }: { session: Session }) {
  const navigate = useNavigate();
  const api = getSupabase();
  const userId = session.user.id;
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<DataTable | "account" | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);
  useEffect(() => {
    let active = true;
    loadPreferences(userId)
      .then((data) => {
        if (active) setPrefs(data);
      })
      .catch(() => {
        if (active) setNotice("Could not load preferences.");
      });
    return () => {
      active = false;
    };
  }, [userId, loadVersion]);

  async function action(callback: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      setNotice(await callback());
    } catch {
      setNotice("This action could not be completed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const result = await api?.auth.signOut({ scope: "local" });
    if (!result || result.error) throw new Error("Logout failed");
    await navigate({ to: "/" });
    return "Signed out.";
  }

  async function allRows(table: DataTable) {
    if (!api) throw new Error("Account unavailable");
    const rows: unknown[] = [];
    const page = 200;
    for (let offset = 0; ; offset += page) {
      const result = await api
        .from(table)
        .select("*")
        .eq("user_id", userId)
        .order(tables[table])
        .range(offset, offset + page - 1);
      if (result.error) throw result.error;
      rows.push(...result.data);
      if (result.data.length < page) return rows;
    }
  }

  async function exportData() {
    const [preferences, conversations, checkins, contactMessages] =
      await Promise.all([
        loadPreferences(userId),
        allRows("conversations"),
        allRows("checkins"),
        allRows("contact_messages"),
      ]);
    const profile = {
      id: userId,
      email: session.user.email,
      displayName: session.user.user_metadata.display_name ?? "",
    };
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { profile, preferences, conversations, checkins, contactMessages },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const download = document.createElement("a");
    download.href = url;
    download.download = "mindaura-data.json";
    download.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "Your export is ready.";
  }

  async function deleteRows(table: DataTable) {
    if (!api) throw new Error("Account unavailable");
    const { error } = await api.from(table).delete().eq("user_id", userId);
    if (error) throw error;
    setConfirm(null);
    return "Records deleted.";
  }

  return (
    <div className="grid gap-5">
      <p className="text-sm" role="status">
        {notice}
      </p>
      <Card className="p-5">
        <h2 className="text-xl font-semibold">Profile</h2>
        <p className="[overflow-wrap:anywhere]">{session.user.email}</p>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const display_name = String(
              new FormData(e.currentTarget).get("name"),
            ).trim();
            void action(async () => {
              const result = await api?.auth.updateUser({
                data: { display_name },
              });
              if (!result || result.error)
                throw new Error("Profile update failed");
              return "Display name updated.";
            });
          }}
        >
          <AuthField
            label="Display name"
            name="name"
            defaultValue={String(session.user.user_metadata.display_name ?? "")}
            maxLength={60}
            autoComplete="nickname"
          />
          <Button disabled={busy}>Save profile</Button>
        </form>
        <Button
          variant="outline"
          className="w-fit"
          disabled={busy}
          onClick={() => void action(signOut)}
        >
          Sign out
        </Button>
      </Card>
      <Card className="p-5">
        <h2 className="text-xl font-semibold">Change password</h2>
        <form
          className="grid max-w-sm gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fields = new FormData(form);
            void action(async () => {
              if (!api || !session.user.email)
                throw new Error("Account unavailable");
              const result = await api.auth.updateUser({
                current_password: String(fields.get("current")),
                password: String(fields.get("password")),
              });
              if (result.error) throw result.error;
              form.reset();
              return "Password changed.";
            });
          }}
        >
          <AuthField
            label="Current password"
            name="current"
            type="password"
            required
            maxLength={512}
            autoComplete="current-password"
          />
          <AuthField
            label="New password"
            name="password"
            type="password"
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
          />
          <Button className="w-fit" disabled={busy}>
            Change password
          </Button>
        </form>
      </Card>
      <Card className="p-5">
        <h2 className="text-xl font-semibold">Privacy and data</h2>
        {prefs ? (
          <>
            <p>
              AI processing {prefs.ai_consent_version ? "is enabled" : "is off"}
              . Check-in storage{" "}
              {prefs.wellness_consent ? "is enabled" : "is off"}.
            </p>
            <div className="flex flex-wrap gap-2">
              {prefs.ai_consent_version && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void action(async () => {
                      setPrefs(
                        await savePreferences(userId, {
                          ai_consent_version: null,
                          save_chats: false,
                        }),
                      );
                      return "AI consent withdrawn. You can delete saved conversations below.";
                    })
                  }
                >
                  Withdraw AI consent
                </Button>
              )}
              {prefs.wellness_consent && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void action(async () => {
                      setPrefs(
                        await savePreferences(userId, {
                          wellness_consent: false,
                        }),
                      );
                      return "Check-in storage consent withdrawn. You can delete existing records below.";
                    })
                  }
                >
                  Withdraw check-in consent
                </Button>
              )}
            </div>
          </>
        ) : (
          <Button
            variant="outline"
            className="w-fit"
            onClick={() => setLoadVersion((n) => n + 1)}
          >
            Reload preferences
          </Button>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void action(exportData)}
          >
            Download my data
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setConfirm("conversations")}
          >
            Delete all saved conversations
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setConfirm("checkins")}
          >
            Delete all check-ins
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={() => setConfirm("account")}
          >
            Delete account
          </Button>
        </div>
        {confirm && (
          <div className="rounded-lg border p-4">
            {confirm === "account" ? (
              <form
                className="grid max-w-sm gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const password = String(
                    new FormData(e.currentTarget).get("current"),
                  );
                  void action(async () => {
                    const response = await fetch("/api/account/delete", {
                      method: "POST",
                      headers: {
                        Authorization: `Bearer ${session.access_token}`,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({ password }),
                    });
                    if (!response.ok) {
                      const failure = (await response.json()) as {
                        error?: string;
                      };
                      return failure.error ?? "Could not delete the account.";
                    }
                    await api?.auth.signOut({ scope: "local" });
                    await navigate({ to: "/" });
                    return "Account deleted.";
                  });
                }}
              >
                <p>
                  Account deletion is permanent. Confirm with your current
                  password.
                </p>
                <AuthField
                  label="Confirm current password"
                  name="current"
                  type="password"
                  required
                  maxLength={512}
                  autoComplete="current-password"
                />
                <Button variant="destructive" className="w-fit" disabled={busy}>
                  Permanently delete account
                </Button>
              </form>
            ) : (
              <>
                <p className="mb-2">Permanently delete these records?</p>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() => void action(() => deleteRows(confirm))}
                >
                  Confirm record deletion
                </Button>
              </>
            )}
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setConfirm(null)}
            >
              Cancel
            </Button>
          </div>
        )}
        <Link to="/data-deletion" className="w-fit underline">
          How data deletion works
        </Link>
      </Card>
    </div>
  );
}
