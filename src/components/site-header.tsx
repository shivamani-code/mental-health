import { Link } from "@tanstack/react-router";
import { Menu, Moon, Sparkles, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { useSession } from "@/integrations/supabase/session";

export function SiteHeader() {
  const { theme, toggle } = useTheme();
  const { session } = useSession();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        document.getElementById("menu-button")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-background focus:p-3"
      >
        Skip to content
      </a>
      <div className="section-inner flex min-h-16 items-center justify-between gap-3">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2 text-lg font-bold"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles aria-hidden="true" className="size-4" />
          </span>
          <span>MindAura AI</span>
        </Link>
        <nav
          aria-label="Primary"
          className={`${open ? "flex" : "hidden"} absolute inset-x-0 top-full flex-col gap-1 border-b bg-background p-3 lg:static lg:flex lg:flex-row lg:border-0 lg:p-0`}
        >
          <Button asChild variant="ghost">
            <Link onClick={() => setOpen(false)} to="/" hash="tools">
              Tools
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link onClick={() => setOpen(false)} to="/" hash="chat">
              Aura chat
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link
              onClick={() => setOpen(false)}
              to="/dashboard"
              search={{ mood: undefined }}
            >
              Dashboard
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link onClick={() => setOpen(false)} to="/blog">
              Library
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link onClick={() => setOpen(false)} to="/" hash="emergency">
              Urgent help
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link
              onClick={() => setOpen(false)}
              to={session ? "/account" : "/login"}
            >
              {session ? "Account" : "Log in"}
            </Link>
          </Button>
        </nav>
        <div className="flex shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={
              theme === "dark"
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
            onClick={toggle}
          >
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 lg:hidden"
            id="menu-button"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
    </header>
  );
}
