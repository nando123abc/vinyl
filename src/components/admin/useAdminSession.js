"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase";

/**
 * Session from the auth cookie (signed in on the front page). "admin" means the account is on
 * the app_owners allow-list. Exposes the client, session state and a fresh access token.
 */
export function useAdminSession() {
  const supabase = useMemo(() => supabaseBrowser(), []);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | signed-out | not-admin | admin | error
  const [message, setMessage] = useState("");

  useEffect(() => {
    let mounted = true;

    async function verify(s) {
      if (!mounted) return;
      setSession(s);
      const email = s?.user?.email?.trim().toLowerCase();
      if (!email) {
        setStatus("signed-out");
        return;
      }
      // Allowed accounts are listed in app_owners (checked by the is_owner() function).
      const { data, error } = await supabase.rpc("is_owner");
      if (!mounted) return;
      if (error) {
        setStatus("error");
        setMessage(error.message || "Failed to verify access.");
      } else {
        setStatus(data ? "admin" : "not-admin");
      }
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => {
      void verify(s);
    });
    supabase.auth.getSession().then(({ data }) => verify(data?.session ?? null));

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe?.();
    };
  }, [supabase]);

  const signIn = useCallback(
    async (email, redirectPath) => {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin + redirectPath },
      });
      return error?.message || "";
    },
    [supabase]
  );

  const signOut = useCallback(() => supabase.auth.signOut(), [supabase]);

  /** Current access token (supabase-js refreshes it as needed). */
  const getToken = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, [supabase]);

  return { supabase, session, status, message, signIn, signOut, getToken };
}
