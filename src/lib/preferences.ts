import { getSupabase } from "../integrations/supabase/client";
import type { Preferences } from "../integrations/supabase/types";

export async function loadPreferences(userId: string) {
  const result = await getSupabase()
    ?.from("preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (!result || result.error) throw new Error("Could not load your settings.");
  return (
    result.data ??
    ({
      user_id: userId,
      ai_consent_version: null,
      save_chats: false,
      wellness_consent: false,
      persona: "therapist",
      language: "auto",
      reminder_time: null,
    } satisfies Preferences)
  );
}

export async function savePreferences(
  userId: string,
  values: Partial<Omit<Preferences, "user_id">>,
) {
  const result = await getSupabase()
    ?.from("preferences")
    .upsert({ ...values, user_id: userId }, { onConflict: "user_id" })
    .select()
    .single();
  if (!result || result.error) throw new Error("Could not save your settings.");
  return result.data;
}
