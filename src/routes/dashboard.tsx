import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { SiteHeader } from "@/components/site-header";
import { CheckinReminder } from "@/components/checkin-reminder";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSupabase } from "@/integrations/supabase/client";
import { useSession } from "@/integrations/supabase/session";
import type { CheckinRow, Preferences } from "@/integrations/supabase/types";
import { loadPreferences, savePreferences } from "@/lib/preferences";
import { CheckinSchema, localDay, startDay, summarize } from "@/lib/wellness";

export const Route = createFileRoute("/dashboard")({
  validateSearch: (search: Record<string, unknown>) => ({
    mood:
      typeof search.mood === "number" && [2, 4, 6, 8, 10].includes(search.mood)
        ? search.mood
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Wellness dashboard | MindAura AI" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: DashboardPage,
});

const field =
  "mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3";
const ratings = { mood: "Mood", stress: "Stress", energy: "Energy" } as const;

function DashboardPage() {
  const { mood } = Route.useSearch();
  const { session, status } = useSession();
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="section-inner py-12">
        <h1 className="section-heading">Your wellness dashboard</h1>
        <p className="mt-2 text-muted-foreground">
          Track how you feel and reflect on changes over time.
        </p>
        {session?.user.email_confirmed_at ? (
          <Checkins
            key={session.user.id}
            userId={session.user.id}
            initialMood={mood}
          />
        ) : (
          <Card className="mt-5 p-5">
            {status === "loading" ? (
              "Checking your session…"
            ) : status === "unavailable" ? (
              "Account services are unavailable on this deployment."
            ) : (
              <p>
                <Link className="underline" to="/login">
                  Sign in
                </Link>{" "}
                with a verified email to view your records.
              </p>
            )}
          </Card>
        )}
      </main>
    </>
  );
}

function Checkins({
  userId,
  initialMood,
}: {
  userId: string;
  initialMood?: number;
}) {
  const api = getSupabase();
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [entries, setEntries] = useState<CheckinRow[]>([]);
  const [days, setDays] = useState(7);
  const [periodEnd, setPeriodEnd] = useState(localDay);
  const [editing, setEditing] = useState<CheckinRow | null>(null);
  const [removing, setRemoving] = useState("");
  const [status, setStatus] = useState("");
  const [checkinStatus, setCheckinStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [formVersion, setFormVersion] = useState(0);

  useEffect(() => {
    let active = true;
    loadPreferences(userId)
      .then((value) => {
        if (active) setPrefs(value);
      })
      .catch(() => {
        if (active) setStatus("Could not load wellness settings.");
      });
    return () => {
      active = false;
    };
  }, [userId, revision]);

  useEffect(() => {
    let active = true;
    async function load() {
      setCheckinStatus("loading");
      const start = startDay(days, new Date(periodEnd + "T12:00:00"));
      const response = await api
        ?.from("checkins")
        .select("*")
        .eq("user_id", userId)
        .gte("day", start)
        .lte("day", periodEnd)
        .order("day");
      if (!active) return;
      if (!response || response.error) setCheckinStatus("error");
      else {
        setEntries(response.data);
        setCheckinStatus("ready");
      }
    }
    if (periodEnd) void load();
    return () => {
      active = false;
    };
  }, [api, userId, days, periodEnd, revision]);

  async function updatePrefs(values: Partial<Preferences>) {
    try {
      setPrefs(await savePreferences(userId, values));
      setStatus("Settings saved.");
    } catch {
      setStatus("Could not save settings. Try again.");
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !api || !prefs?.wellness_consent) return;
    const data = new FormData(event.currentTarget);
    const sleep = String(data.get("sleep_hours") ?? "");
    const parsed = CheckinSchema.safeParse({
      day: String(data.get("day")),
      mood: Number(data.get("mood")),
      energy: Number(data.get("energy")),
      stress: Number(data.get("stress")),
      sleep_hours: sleep === "" ? null : Number(sleep),
      notes: String(data.get("notes") ?? ""),
    });
    if (!parsed.success || parsed.data.day > localDay())
      return setStatus("Check your date and ratings.");
    setBusy(true);
    try {
      const record = { ...parsed.data, user_id: userId };
      const response = editing
        ? await api
            .from("checkins")
            .update(record)
            .eq("user_id", userId)
            .eq("day", editing.day)
            .select("day")
            .single()
        : await api.from("checkins").insert(record).select("day").single();
      if (response.error) {
        setStatus(
          response.error.code === "23505"
            ? "There’s already a check-in for that date. Find it in your history to edit it."
            : "Could not save the check-in. Try again.",
        );
        return;
      }
      setStatus("Check-in saved.");
      setEditing(null);
      setFormVersion((n) => n + 1);
      if (
        parsed.data.day < startDay(days, new Date(periodEnd + "T12:00:00")) ||
        parsed.data.day > periodEnd
      )
        setPeriodEnd(parsed.data.day);
      setRevision((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function remove(day: string) {
    if (!api || busy) return;
    setBusy(true);
    try {
      const result = await api
        .from("checkins")
        .delete()
        .eq("user_id", userId)
        .eq("day", day)
        .select("day")
        .single();
      if (result.error) return setStatus("Could not delete the check-in.");
      setRemoving("");
      if (editing?.day === day) setEditing(null);
      setRevision((n) => n + 1);
      setStatus("Check-in deleted.");
    } finally {
      setBusy(false);
    }
  }

  const summary = checkinStatus === "ready" ? summarize(entries) : null;

  return (
    <div className="mt-6 grid gap-5">
      <p role="status" className="text-sm">
        {status}
      </p>
      {!prefs ? (
        <Card className="p-5">
          {status || "Loading settings…"}{" "}
          {status && (
            <Button onClick={() => setRevision((n) => n + 1)}>Try again</Button>
          )}
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <Card className="min-w-0 p-5">
            <h2 className="text-xl font-semibold">
              {editing ? "Edit check-in" : "Daily check-in"}
            </h2>
            {!prefs.wellness_consent ? (
              <>
                <p>
                  Check-in ratings and optional journal notes are stored in your
                  account. Aura does not receive them.{" "}
                  <Link to="/privacy" className="underline">
                    Privacy information
                  </Link>
                  .
                </p>
                <Button
                  className="w-fit"
                  onClick={() => void updatePrefs({ wellness_consent: true })}
                >
                  Allow check-in storage
                </Button>
              </>
            ) : (
              <form
                key={editing?.day ?? formVersion}
                onSubmit={submit}
                className="grid gap-4"
              >
                <label className="text-sm">
                  Date
                  <input
                    name="day"
                    required
                    type="date"
                    className={field}
                    defaultValue={editing?.day ?? localDay()}
                    max={localDay()}
                    readOnly={!!editing}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {Object.entries(ratings).map(([key, name]) => {
                    const rating = key as keyof typeof ratings;
                    return (
                      <label className="text-sm" key={key}>
                        {name} (1–10)
                        <input
                          name={key}
                          className={field}
                          min={1}
                          max={10}
                          type="number"
                          required
                          defaultValue={
                            editing?.[rating] ??
                            (rating === "mood" ? (initialMood ?? 5) : 5)
                          }
                        />
                      </label>
                    );
                  })}
                </div>
                <label className="text-sm">
                  Hours slept (optional)
                  <input
                    name="sleep_hours"
                    className={field}
                    type="number"
                    min={0}
                    max={24}
                    step="0.1"
                    defaultValue={editing?.sleep_hours ?? ""}
                  />
                </label>
                <label className="text-sm">
                  Journal note (optional)
                  <textarea
                    name="notes"
                    className={field + " py-2"}
                    rows={3}
                    maxLength={500}
                    defaultValue={editing?.notes ?? ""}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button disabled={busy}>Save check-in</Button>
                  {editing && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditing(null)}
                    >
                      Cancel edit
                    </Button>
                  )}
                </div>
              </form>
            )}
          </Card>
          <CheckinReminder
            userId={userId}
            value={prefs.reminder_time}
            onSave={(reminder_time) => updatePrefs({ reminder_time })}
          />
        </div>
      )}
      <Card className="min-w-0 p-5">
        <h2 className="text-xl font-semibold">Wellness trends</h2>
        <div className="flex flex-wrap gap-4">
          <label className="text-sm">
            Time window
            <select
              value={days}
              className={field}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
            </select>
          </label>
          <label className="text-sm">
            Ending on
            <input
              className={field}
              type="date"
              value={periodEnd}
              max={localDay()}
              onChange={(e) => {
                if (e.target.value) setPeriodEnd(e.target.value);
              }}
            />
          </label>
        </div>
        {checkinStatus === "loading" && <p>Loading check-ins…</p>}
        {checkinStatus === "error" && (
          <p>
            Could not load check-ins.{" "}
            <Button variant="outline" onClick={() => setRevision((n) => n + 1)}>
              Try again
            </Button>
          </p>
        )}
        {checkinStatus === "ready" && !summary && (
          <p>Log at least three days in this window to see averages.</p>
        )}
        {summary && (
          <>
            <p className="text-sm">
              Across {summary.count} check-ins, your average mood was{" "}
              {summary.mood}/10, energy {summary.energy}/10, and stress{" "}
              {summary.stress}/10.{" "}
              {summary.sleep !== null
                ? `Average sleep was ${summary.sleep} hours across ${summary.sleepCount} logged nights.`
                : "No sleep entries in this period."}
            </p>
            <p className="text-sm text-muted-foreground">
              Each average uses the entries you logged in this window. You might
              reflect on what happened on days when your ratings felt different.
            </p>
            <div className="h-60 min-w-0" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={entries}>
                  <CartesianGrid strokeDasharray="4 4" />
                  <XAxis
                    dataKey="day"
                    tickFormatter={(day: string) => day.slice(5)}
                  />
                  <YAxis domain={[1, 10]} width={28} />
                  <Legend />
                  <Line
                    name="Mood"
                    dataKey="mood"
                    stroke="var(--chart-1)"
                    isAnimationActive={false}
                  />
                  <Line
                    name="Energy"
                    dataKey="energy"
                    stroke="var(--chart-2)"
                    isAnimationActive={false}
                  />
                  <Line
                    name="Stress"
                    dataKey="stress"
                    stroke="var(--chart-3)"
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </Card>
      {checkinStatus === "ready" && (
        <Card className="min-w-0 p-5">
          <h2 className="text-xl font-semibold">Check-in history</h2>
          {!entries.length && <p>No check-ins in this date range.</p>}
          <ul className="grid gap-3">
            {entries
              .slice()
              .reverse()
              .map((entry) => (
                <li key={entry.day} className="rounded-lg border p-3">
                  <strong>
                    <time dateTime={entry.day}>{entry.day}</time>
                  </strong>
                  <p className="text-sm">
                    Mood {entry.mood} · Stress {entry.stress} · Energy{" "}
                    {entry.energy}
                    {entry.sleep_hours !== null &&
                      ` · Sleep ${entry.sleep_hours} h`}
                  </p>
                  {entry.notes && (
                    <p className="my-2 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
                      {entry.notes}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      disabled={!prefs?.wellness_consent}
                      onClick={() => {
                        setEditing(entry);
                        document
                          .getElementById("main-content")
                          ?.scrollIntoView();
                      }}
                    >
                      Edit
                    </Button>
                    {removing === entry.day ? (
                      <>
                        <Button
                          variant="destructive"
                          disabled={busy}
                          onClick={() => void remove(entry.day)}
                        >
                          Delete this check-in
                        </Button>
                        <Button variant="ghost" onClick={() => setRemoving("")}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() => setRemoving(entry.day)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      )}
      <Link className="w-fit underline" to="/account">
        Export data or manage consent
      </Link>
    </div>
  );
}
