import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "./client";

export function useSession() {
  const [state, setState] = useState<{
    session: Session | null;
    status: "loading" | "ready" | "unavailable";
  }>({
    session: null,
    status: "loading",
  });
  useEffect(() => {
    const client = getSupabase();
    if (!client) {
      setState({ session: null, status: "unavailable" });
      return;
    }
    const { data } = client.auth.onAuthStateChange((_event, session) =>
      setState({ session, status: "ready" }),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return state;
}
