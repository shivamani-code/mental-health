import { Link } from "@tanstack/react-router";
import { Card } from "./ui/card";

export function AuthLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main
      id="main-content"
      className="gradient-hero grid min-h-screen place-items-center px-4 py-10"
    >
      <Card className="w-full max-w-md min-w-0 p-5 sm:p-8">
        <Link to="/" className="w-fit font-semibold underline">
          MindAura AI
        </Link>
        <h1 className="section-heading">{title}</h1>
        {children}
      </Card>
    </main>
  );
}

export function AuthField({
  label,
  ...props
}: React.ComponentProps<"input"> & { label: string }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      <input
        {...props}
        className="min-h-11 min-w-0 rounded-lg border bg-background px-3"
      />
    </label>
  );
}
