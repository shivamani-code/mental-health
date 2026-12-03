import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useSession } from "@/integrations/supabase/session";
import { getSupabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function Contact() {
  const { session, status } = useSession();
  return (
    <section id="contact" className="page-section bg-muted/35">
      <div className="section-inner">
        <h2 className="section-heading">Contact MindAura</h2>
        <p className="mt-2 text-muted-foreground">
          Use this form for product or account questions. Please keep medical
          and journal details out of your message.
        </p>
        {session?.user.email_confirmed_at ? (
          <ContactForm key={session.user.id} />
        ) : (
          <p className="mt-4">
            {status === "unavailable" ? (
              "The contact form is unavailable on this deployment."
            ) : (
              <>
                <Link to="/login" className="underline">
                  Sign in
                </Link>{" "}
                with a verified email to send a message.
              </>
            )}
          </p>
        )}
      </div>
    </section>
  );
}

function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const topic = String(fields.get("subject")).trim();
    const body = String(fields.get("message")).trim();
    if (topic.length < 3 || body.length < 10 || busy)
      return setNotice(
        "Enter a subject and at least 10 characters in the message.",
      );
    setBusy(true);
    try {
      const result = await getSupabase()?.rpc("submit_contact", {
        topic,
        body,
      });
      if (!result || result.error)
        setNotice("Could not send the message. Try again.");
      else if (!result.data)
        setNotice("You’ve reached the contact limit. Try again later.");
      else {
        form.reset();
        setNotice("Message received.");
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="mt-5 grid max-w-xl gap-4" onSubmit={submit}>
      <label className="grid gap-1">
        Subject
        <input
          className="min-h-11 rounded-lg border bg-background px-3"
          name="subject"
          required
          minLength={3}
          maxLength={100}
        />
      </label>
      <label className="grid gap-1">
        Message
        <textarea
          className="rounded-lg border bg-background p-3"
          name="message"
          required
          minLength={10}
          maxLength={2000}
          rows={4}
        />
      </label>
      <Button className="w-fit" disabled={busy}>
        {busy ? "Sending…" : "Send message"}
      </Button>
      <p role="status">{notice}</p>
    </form>
  );
}
