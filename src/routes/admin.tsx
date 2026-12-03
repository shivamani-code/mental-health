import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArticleAdmin } from "@/components/article-admin";
import { ArticleLayout } from "@/components/article-layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSupabase } from "@/integrations/supabase/client";
import { useSession } from "@/integrations/supabase/session";
import type { AuditRow, ContactRow } from "@/integrations/supabase/types";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Administration | MindAura AI" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const { session, status } = useSession();
  return (
    <ArticleLayout>
      <h1 className="section-heading">Administration</h1>
      {session ? (
        <Inbox key={session.user.id} />
      ) : (
        <Card className="p-5">
          {status === "loading" ? (
            "Checking access…"
          ) : status === "unavailable" ? (
            "Account services are unavailable."
          ) : (
            <p>
              <Link to="/login" className="underline">
                Sign in
              </Link>{" "}
              to continue.
            </p>
          )}
        </Card>
      )}
    </ArticleLayout>
  );
}
const pageSize = 20;
function Inbox() {
  const api = getSupabase();
  const [role, setRole] = useState<"loading" | "denied" | "error" | "admin">(
    "loading",
  );
  const [rows, setRows] = useState<ContactRow[]>([]);
  const [events, setEvents] = useState<AuditRow[]>([]);
  const [unread, setUnread] = useState(false);
  const [sort, setSort] = useState<"new" | "old">("new");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      const access = await api?.rpc("is_admin");
      if (!active) return;
      if (!access || access.error) {
        setRole("error");
        return;
      }
      if (!access.data) {
        setRole("denied");
        setRows([]);
        setEvents([]);
        return;
      }
      setRole("admin");
      if (!api) return;
      let messages = api
        .from("contact_messages")
        .select("*")
        .ilike("subject", `%${query.replace(/[\\%_]/g, "\\$&")}%`);
      if (unread) messages = messages.eq("read", false);
      const [inbox, audit] = await Promise.all([
        messages
          .order("created_at", { ascending: sort === "old" })
          .order("id")
          .range(page * pageSize, page * pageSize + pageSize),
        api
          .from("audit_events")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      if (!active) return;
      if (inbox.error || audit.error) {
        setStatus("Could not refresh the inbox or activity log.");
        setRows([]);
        setEvents([]);
      } else {
        setRows(inbox.data);
        setEvents(audit.data);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [api, query, sort, page, unread, revision]);
  async function manage(id: string, operation: string) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await api?.rpc("manage_contact", {
        target: id,
        operation,
      });
      setStatus(
        result?.data ? "Inbox updated." : "Could not update this message.",
      );
      setRevision((n) => n + 1);
      setPending("");
    } finally {
      setBusy(false);
    }
  }
  if (role !== "admin")
    return (
      <Card className="p-5">
        {role === "loading"
          ? "Checking access…"
          : role === "denied"
            ? "Administrator access is required."
            : "Could not verify administrator access."}
        {role === "error" && (
          <Button onClick={() => setRevision((n) => n + 1)}>Try again</Button>
        )}
      </Card>
    );
  return (
    <div className="grid min-w-0 gap-4">
      <h2 className="text-xl font-semibold">Contact inbox</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Search subject
          <input
            type="search"
            className="min-h-11 rounded-lg border bg-background px-2"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Sort
          <select
            className="min-h-11 rounded-lg border bg-background px-2"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value === "old" ? "old" : "new");
              setPage(0);
            }}
          >
            <option value="new">Newest first</option>
            <option value="old">Oldest first</option>
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={unread}
            onChange={(e) => {
              setUnread(e.target.checked);
              setPage(0);
            }}
          />{" "}
          Unread only
        </label>
      </div>
      <p role="status">{status}</p>
      {!rows.length && <p>No matching messages.</p>}
      {rows.slice(0, pageSize).map((row) => (
        <Card key={row.id} className="min-w-0 p-4">
          <h3 className="font-semibold [overflow-wrap:anywhere]">
            {row.subject}
          </h3>
          <p className="text-xs text-muted-foreground">
            <time dateTime={row.created_at}>
              {new Date(row.created_at).toLocaleString()}
            </time>{" "}
            · {row.read ? "Read" : "Unread"}
          </p>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
            {row.message}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void manage(row.id, row.read ? "unread" : "read")}
            >
              {row.read ? "Mark unread" : "Mark read"}
            </Button>
            {pending === row.id ? (
              <>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() => void manage(row.id, "delete")}
                >
                  Confirm deletion
                </Button>
                <Button variant="ghost" onClick={() => setPending("")}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setPending(row.id)}>
                Delete message
              </Button>
            )}
          </div>
        </Card>
      ))}
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={page === 0}
          onClick={() => setPage((n) => n - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          disabled={rows.length <= pageSize}
          onClick={() => setPage((n) => n + 1)}
        >
          Next
        </Button>
      </div>
      <ArticleAdmin />
      <h2 className="text-xl font-semibold">Recent admin activity</h2>
      {!events.length && <p>No activity recorded.</p>}
      <ul className="space-y-2 text-sm">
        {events.map((event) => (
          <li key={event.id}>
            <time dateTime={event.created_at}>
              {new Date(event.created_at).toLocaleString()}
            </time>{" "}
            · {event.action}
          </li>
        ))}
      </ul>
    </div>
  );
}
