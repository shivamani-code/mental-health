import { createClient } from "@supabase/supabase-js";
import {
  authenticate,
  supabaseEnvironment,
} from "../integrations/supabase/request.server";
import { boundedJson, json } from "./chat-endpoint.server";

export async function deleteAccount(request: Request) {
  if (request.method !== "POST")
    return json({ error: "Method not allowed." }, 405);
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    return json({ error: "Expected a JSON request." }, 415);
  const auth = await authenticate(request);
  if (!auth?.user.email)
    return json({ error: "Sign in again to continue." }, 401);
  const settings = supabaseEnvironment();
  const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!settings || !adminKey)
    return json(
      { error: "Account deletion is unavailable on this deployment." },
      503,
    );
  const body = await boundedJson(request, 2048).catch(() => null);
  const password =
    body && typeof body === "object" && "password" in body
      ? body.password
      : null;
  if (
    typeof password !== "string" ||
    password.length < 1 ||
    password.length > 512
  )
    return json({ error: "Enter your current password." }, 400);
  const options = {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(10000) }),
    },
  };
  const confirmation = createClient(settings.url, settings.key, options);
  const result = await confirmation.auth.signInWithPassword({
    email: auth.user.email,
    password,
  });
  if (result.data.user?.id !== auth.user.id)
    return json({ error: "Could not confirm your password." }, 403);
  await confirmation.auth.signOut({ scope: "local" });
  const admin = createClient(settings.url, adminKey, options);
  const { error } = await admin.auth.admin.deleteUser(auth.user.id);
  return error
    ? json({ error: "Could not delete the account. Try again later." }, 503)
    : json({ deleted: true });
}
