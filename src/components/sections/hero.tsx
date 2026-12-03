import { Link } from "@tanstack/react-router";
import { ArrowRight, MoonStar, NotebookPen, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Hero() {
  return (
    <section className="gradient-hero border-b">
      <div className="section-inner grid items-center gap-8 py-16 md:grid-cols-[1.35fr_1fr] md:py-24">
        <div className="min-w-0">
          <p className="mb-4 text-sm font-semibold text-muted-foreground">
            Everyday emotional wellness
          </p>
          <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-7xl">
            Make space for <span className="text-primary">how you feel.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            Check in with yourself, take a breathing break, or talk through
            what’s on your mind with Aura.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link to="/signup">
                Create an account <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href="#tools">Explore wellness tools</a>
            </Button>
          </div>
        </div>
        <div className="min-w-0 rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
          <p className="mb-4 text-lg font-semibold">What would help today?</p>
          <div className="grid gap-2">
            <Link
              to="/dashboard"
              search={{ mood: undefined }}
              className="flex items-center gap-3 rounded-xl bg-muted p-4 hover:bg-accent"
            >
              <NotebookPen aria-hidden="true" className="size-5 shrink-0" /> Log
              a check-in
            </Link>
            <a
              href="#tools"
              className="flex items-center gap-3 rounded-xl bg-muted p-4 hover:bg-accent"
            >
              <Waves aria-hidden="true" className="size-5 shrink-0" /> Take a
              breathing break
            </a>
            <a
              href="#chat"
              className="flex items-center gap-3 rounded-xl bg-muted p-4 hover:bg-accent"
            >
              <MoonStar aria-hidden="true" className="size-5 shrink-0" /> Talk
              with Aura
            </a>
            <Link
              to="/video-session"
              className="rounded-xl p-3 text-sm underline"
            >
              Open a camera and voice session
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
