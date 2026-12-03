import { z } from "zod";
import type { CheckinRow } from "../integrations/supabase/types";

export const CheckinSchema = z.object({
  day: z.iso.date(),
  mood: z.number().int().min(1).max(10),
  energy: z.number().int().min(1).max(10),
  stress: z.number().int().min(1).max(10),
  sleep_hours: z.number().min(0).max(24).nullable(),
  notes: z.string().trim().max(500),
});

export function localDay(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function startDay(days: number, now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() - days + 1);
  return localDay(date);
}

export function summarize(entries: CheckinRow[]) {
  if (entries.length < 3) return null;
  const average = (values: number[]) =>
    Math.round(
      (values.reduce((sum, value) => sum + value, 0) * 10) / values.length,
    ) / 10;
  const sleep = entries.flatMap((entry) =>
    entry.sleep_hours === null ? [] : [entry.sleep_hours],
  );
  return {
    count: entries.length,
    mood: average(entries.map((entry) => entry.mood)),
    stress: average(entries.map((entry) => entry.stress)),
    energy: average(entries.map((entry) => entry.energy)),
    sleep: sleep.length ? average(sleep) : null,
    sleepCount: sleep.length,
  };
}

export function nextReminder(time: string, now: Date) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [hour, minute] = time.split(":").map(Number);
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
  );
  if (target > now) return target;
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    hour,
    minute,
  );
}
