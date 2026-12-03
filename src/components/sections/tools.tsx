import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const phases = ["Inhale", "Hold", "Exhale", "Rest"] as const;
const reflections = [
  "Notice one thing that helped you get through today, however small.",
  "You can give an unfinished thought a place to rest by writing down a few words.",
  "Pick one thing that feels manageable in the next ten minutes.",
  "Try asking yourself what you would say to a friend in the same situation.",
];
const moods = [
  { value: 2, label: "Very low" },
  { value: 4, label: "Low" },
  { value: 6, label: "Okay" },
  { value: 8, label: "Good" },
  { value: 10, label: "Great" },
];

function BreathingExercise() {
  const [duration, setDuration] = useState(64);
  const [elapsed, setElapsed] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const interval = window.setInterval(() => setFrame(performance.now()), 100);
    return () => window.clearInterval(interval);
  }, [startedAt]);
  const time = Math.min(
    duration,
    Math.floor(
      (elapsed + (startedAt === null ? 0 : Math.max(0, frame - startedAt))) /
        1000,
    ),
  );
  const done = time === duration;
  const running = startedAt !== null && !done;
  useEffect(() => {
    if (done && startedAt !== null) {
      setElapsed(duration * 1000);
      setStartedAt(null);
    }
  }, [done, startedAt, duration]);
  const phase = phases[Math.floor(time / 4) % phases.length];
  function startPause() {
    const now = performance.now();
    if (startedAt !== null) {
      setElapsed(elapsed + (now - startedAt));
      setStartedAt(null);
    } else {
      if (done) setElapsed(0);
      setStartedAt(now);
      setFrame(now);
    }
  }
  return (
    <Card className="p-5">
      <h3 className="text-xl font-semibold">Box breathing</h3>
      <p className="text-sm text-muted-foreground">
        Breathe in, hold, breathe out and rest for four seconds each. Stop if
        you feel lightheaded or uncomfortable.
      </p>
      <div className="grid min-h-28 place-content-center rounded-xl bg-accent text-center">
        <p className="text-xl font-semibold" role="status">
          {done ? "Session complete" : time === 0 && !running ? "Ready" : phase}
        </p>
        {!done && (
          <p aria-hidden="true" className="tabular-nums">
            {4 - (time % 4)}s
          </p>
        )}
        <p className="text-sm tabular-nums">{duration - time}s remaining</p>
      </div>
      <label className="grid gap-1 text-sm">
        Session duration
        <select
          className="min-h-11 rounded-lg border bg-background px-2"
          value={duration}
          disabled={running}
          onChange={(e) => {
            setDuration(Number(e.target.value));
            setElapsed(0);
            setStartedAt(null);
          }}
        >
          <option value={64}>1 minute, 4 seconds</option>
          <option value={128}>2 minutes, 8 seconds</option>
          <option value={192}>3 minutes, 12 seconds</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button onClick={startPause}>
          {running
            ? "Pause"
            : done
              ? "Start again"
              : elapsed
                ? "Resume"
                : "Start breathing"}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setElapsed(0);
            setStartedAt(null);
          }}
        >
          Reset
        </Button>
      </div>
    </Card>
  );
}

function Reflection() {
  const [reflection, setReflection] = useState(0);
  return (
    <Card className="p-5">
      <h3 className="text-xl font-semibold">A moment to reflect</h3>
      <p className="text-muted-foreground" role="status">
        {reflections[reflection]}
      </p>
      <Button
        variant="outline"
        className="mt-auto w-fit"
        onClick={() => setReflection((n) => (n + 1) % reflections.length)}
      >
        Next prompt
      </Button>
    </Card>
  );
}

export function Tools() {
  return (
    <section id="tools" className="page-section bg-muted/35">
      <div className="section-inner">
        <h2 className="section-heading">Wellness tools</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <BreathingExercise />
          <Card className="p-5">
            <h3 className="text-xl font-semibold">How are you feeling?</h3>
            <p className="text-sm text-muted-foreground">
              Choose a mood to start a check-in. You’ll review it before saving.
            </p>
            <div className="flex flex-wrap gap-2">
              {moods.map((mood) => (
                <Button key={mood.value} asChild variant="outline">
                  <Link to="/dashboard" search={{ mood: mood.value }}>
                    {mood.label}
                  </Link>
                </Button>
              ))}
            </div>
          </Card>
          <Reflection />
        </div>
      </div>
    </section>
  );
}
