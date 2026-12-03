import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { getSupabase } from "@/integrations/supabase/client";
import type { ArticleRow } from "@/integrations/supabase/types";

const fieldClass = "min-h-11 rounded-lg border bg-background px-2";
const blank = {
  slug: "",
  title: "",
  category: "",
  summary: "",
  body: "",
  source: "",
  source_url: "",
};
const fields = [
  ["slug", "URL slug", 72],
  ["title", "Title", 100],
  ["category", "Category", 40],
  ["summary", "Summary", 220],
  ["source", "Source name", 150],
  ["source_url", "Source HTTPS URL", 250],
] as const;

export function ArticleAdmin() {
  const [rows, setRows] = useState<ArticleRow[]>([]);
  const [selected, setSelected] = useState<ArticleRow | null>(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    getSupabase()
      ?.from("articles")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200)
      .then((result) => {
        if (!active) return;
        if (result.error) setNotice("Could not load managed articles.");
        else setRows(result.data);
      });
    return () => {
      active = false;
    };
  }, [revision]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const submitter = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null;
    const publish = submitter?.value === "publish";
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    let url: URL;
    try {
      url = new URL(value("source_url"));
    } catch {
      return setNotice("Enter a valid HTTPS source URL.");
    }
    if (url.protocol !== "https:" || url.username || url.password)
      return setNotice("Enter a valid HTTPS source URL.");
    setBusy(true);
    try {
      const result = await getSupabase()?.rpc("write_article", {
        article_id: selected?.id ?? null,
        article_slug: value("slug"),
        article_title: value("title"),
        article_category: value("category"),
        article_body: value("body"),
        article_summary: value("summary"),
        article_source: value("source"),
        article_url: url.toString(),
        publish,
      });
      if (!result?.data)
        return setNotice(
          "Could not save the article. Check its fields and use a unique URL slug.",
        );
      setNotice(publish ? "Article published." : "Draft saved.");
      setSelected(null);
      setRevision((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="min-w-0 p-5">
      <h2 className="text-xl font-semibold">Manage articles</h2>
      <label className="grid min-w-0 gap-1 text-sm">
        Choose an article
        <select
          className={fieldClass}
          value={selected?.id ?? ""}
          onChange={(e) =>
            setSelected(rows.find((row) => row.id === e.target.value) ?? null)
          }
        >
          <option value="">New article</option>
          {rows.map((row) => (
            <option key={row.id} value={row.id}>
              {row.title} ({row.published_at ? "published" : "draft"})
            </option>
          ))}
        </select>
      </label>
      <form
        className="grid gap-3"
        onSubmit={submit}
        key={(selected?.id ?? "new") + revision}
      >
        {fields.map(([name, label, length]) => (
          <label key={name} className="grid gap-1 text-sm">
            {label}
            <input
              name={name}
              className={fieldClass}
              type={name === "source_url" ? "url" : "text"}
              required
              maxLength={length}
              defaultValue={(selected ?? blank)[name]}
              pattern={
                name === "slug" ? "[a-z0-9]+(?:\\-[a-z0-9]+)*" : undefined
              }
            />
          </label>
        ))}
        <label className="grid gap-1 text-sm">
          Article text (blank line between paragraphs)
          <textarea
            name="body"
            className={fieldClass + " py-2"}
            defaultValue={selected?.body ?? ""}
            rows={6}
            required
            minLength={40}
            maxLength={20000}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <Button value="draft" variant="outline" disabled={busy}>
            {selected?.published_at ? "Unpublish and save draft" : "Save draft"}
          </Button>
          <Button value="publish" disabled={busy}>
            Publish article
          </Button>
        </div>
      </form>
      <p role="status">{notice}</p>
    </Card>
  );
}
