import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export function supabaseEnvironment() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password || parsed.search || parsed.hash)
      return null;
    if (
      parsed.protocol !== "https:" &&
      !(
        parsed.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)
      )
    )
      return null;
    return { url, key };
  } catch {
    return null;
  }
}

export async function authenticate(request: Request) {
  const settings = supabaseEnvironment();
  const token = /^Bearer ([A-Za-z0-9_.-]{16,4096})$/.exec(
    request.headers.get("authorization") ?? "",
  )?.[1];
  if (!settings || !token) return null;
  const timeout = AbortSignal.any([request.signal, AbortSignal.timeout(8000)]);
  const client = createClient<Database>(settings.url, settings.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => fetch(input, { ...init, signal: timeout }),
    },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.email_confirmed_at) return null;
  return { client, user: data.user };
}
