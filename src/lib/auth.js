// Server-side session helpers (cookie session via @supabase/ssr).
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

/** The signed-in user (validated with Supabase Auth), or null. Cached per request. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data?.user ?? null;
});

/**
 * Only allow same-site relative paths as a post-sign-in destination
 * ("/dashboard", "/item/…?x=1"), never "//evil.com" or "https://…".
 */
export function safeNext(next) {
  const v = typeof next === "string" ? next : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
}

/** For server pages: the user, or redirect to the front page with ?next= to come back. */
export async function requireUser(nextPath) {
  const user = await getUser();
  if (!user) redirect(nextPath && nextPath !== "/" ? `/?next=${encodeURIComponent(safeNext(nextPath))}` : "/");
  return user;
}
