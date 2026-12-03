import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="border-t bg-card">
      <div className="section-inner flex flex-wrap items-start justify-between gap-6 py-8">
        <div>
          <p className="font-semibold">MindAura AI</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Original project attribution: Shubham Chadda · CodeKutumb
          </p>
        </div>
        <nav
          className="flex max-w-lg flex-wrap gap-x-4 gap-y-2 text-sm"
          aria-label="Policies and support"
        >
          <Link to="/privacy" className="underline">
            Privacy
          </Link>
          <Link to="/terms" className="underline">
            Terms
          </Link>
          <Link to="/disclaimer" className="underline">
            AI and medical disclaimer
          </Link>
          <Link to="/guidelines" className="underline">
            Guidelines
          </Link>
          <Link to="/cookies" className="underline">
            Cookies and storage
          </Link>
          <Link to="/data-deletion" className="underline">
            Data deletion
          </Link>
          <Link to="/" hash="contact" className="underline">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}
