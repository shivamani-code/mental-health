import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { localDay, nextReminder } from "@/lib/wellness";

export function CheckinReminder({
  userId,
  value,
  onSave,
}: {
  userId: string;
  value: string | null;
  onSave: (time: string | null) => Promise<void>;
}) {
  const [time, setTime] = useState(value ?? "20:00");
  const [permission, setPermission] = useState<
    NotificationPermission | "unavailable"
  >("unavailable");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setPermission(
      "Notification" in window ? Notification.permission : "unavailable",
    );
  }, []);
  useEffect(() => {
    if (!value) return;
    let expected = nextReminder(value, new Date());
    const channel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("mindaura-reminders")
        : null;
    let lastSeen = "";
    if (channel)
      channel.onmessage = ({ data }) => {
        if (typeof data === "string") lastSeen = data;
      };
    async function check() {
      if (!expected) return;
      const now = new Date();
      if (now < expected) {
        const recalculated = nextReminder(value!, now);
        if (recalculated && localDay(recalculated) === localDay(expected))
          expected = recalculated;
        return;
      }
      const due = expected;
      expected = nextReminder(value!, now);
      if (
        now.getTime() - due.getTime() > 60 * 60 * 1000 ||
        document.visibilityState !== "visible"
      )
        return;
      const key = `mindaura.reminded.${userId}`;
      const day = localDay(due);
      const notify = () => {
        if (lastSeen === day) return;
        try {
          if (localStorage.getItem(key) === day) return;
          localStorage.setItem(key, day);
        } catch {
          /* Local storage can be disabled. */
        }
        lastSeen = day;
        channel?.postMessage(day);
        toast("You have a MindAura reminder.");
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("MindAura reminder", {
              tag: "mindaura-daily",
              icon: "/favicon.svg",
            });
          } catch {
            /* Keep the in-app reminder on browsers that reject notifications. */
          }
        }
      };
      if (navigator.locks) await navigator.locks.request(key, notify);
      else notify();
    }
    const timer = window.setInterval(() => void check(), 5000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      channel?.close();
    };
  }, [userId, value]);
  async function save(next: string | null) {
    setBusy(true);
    try {
      await onSave(next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="text-xl font-semibold">Daily reminder</h2>
      <p className="text-sm text-muted-foreground">
        Reminders use your device’s local time and require an open, visible
        dashboard.
      </p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save(time);
        }}
      >
        <label className="grid gap-1 text-sm">
          Reminder time
          <input
            required
            type="time"
            className="min-h-11 rounded-lg border bg-background px-2"
            value={time}
            onChange={(event) => setTime(event.target.value)}
          />
        </label>
        <Button disabled={busy}>
          {value ? "Update reminder" : "Enable reminder"}
        </Button>
        {value && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void save(null)}
          >
            Disable reminder
          </Button>
        )}
      </form>
      <p className="text-sm" role="status">
        {value ? `Reminder enabled for ${value}.` : "Reminders are off."}
      </p>
      {permission === "default" && (
        <Button
          className="w-fit"
          variant="outline"
          onClick={() => {
            void Notification.requestPermission()
              .then(setPermission)
              .catch(() => setPermission("unavailable"));
          }}
        >
          Allow system notifications
        </Button>
      )}
      {permission === "denied" && (
        <p className="text-sm">
          System notifications are blocked. In-app reminders remain available.
        </p>
      )}
    </Card>
  );
}
