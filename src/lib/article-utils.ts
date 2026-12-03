import type { ArticleRow } from "../integrations/supabase/types";
import { articles } from "./articles";

export type Article = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  paragraphs: readonly string[];
  source: string;
  url: string;
};

export function articleFromRow(row: ArticleRow): Article[] {
  try {
    const parsed = new URL(row.source_url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password)
      return [];
    return [
      {
        slug: row.slug,
        title: row.title,
        category: row.category,
        summary: row.summary,
        paragraphs: row.body.split(/\r?\n(?:\s*\r?\n)+/).filter(Boolean),
        source: row.source,
        url: parsed.toString(),
      },
    ];
  } catch {
    return [];
  }
}

export function withBuiltIn(published: Article[]) {
  return [...published, ...articles];
}
