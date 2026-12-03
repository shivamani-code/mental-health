import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let client: ReturnType<typeof createClient<Database>> | undefined;

export function getSupabase() {
  if (!url || !key || typeof window === "undefined") return null;
  try {
    return (client ??= createClient<Database>(url, key, {
      auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true },
    }));
  } catch {
    return null;
  }
}
