"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase";

/**
 * Same sign-in model as /admin: Supabase magic link, session in localStorage, admin = email in
 * public.admins. Exposes the client, session state and a fresh access token for API calls.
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
      const { data, error } = await supabase
        .from("admins")
        .select("email")
        .ilike("email", email.replace(/[\\%_]/g, (c) => `\\${c}`))
        .maybeSingle();
      if (!mounted) return;
      if (error) {
        setStatus("error");
        setMessage(error.message || "Failed to verify admin access.");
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
