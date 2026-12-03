import { createClient } from "@supabase/supabase-js";
import type { Database } from "../integrations/supabase/types";
import { supabaseEnvironment } from "../integrations/supabase/request.server";
import { articleFromRow } from "./article-utils";

export async function fetchPublished() {
  const settings = supabaseEnvironment();
  if (!settings) return [];
  const timeout = AbortSignal.timeout(2500);
  try {
    const api = createClient<Database>(settings.url, settings.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const query = await api
      .from("articles")
      .select("*")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .order("slug")
      .limit(200)
      .abortSignal(timeout);
    return query.error ? [] : query.data.flatMap(articleFromRow);
  } catch {
    return [];
  }
}
