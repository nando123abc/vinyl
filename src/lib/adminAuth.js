// Server-side gate for route handlers (lookups, export): a signed-in account that is on the
// app_owners allow-list (checked with the security-definer is_owner() function from
// 20261130_accounts.sql). Every owner manages their own vault, so this replaces the old
// single-admin check against public.admins.
//
// The session normally comes from the auth cookie. `Authorization: Bearer <access token>` is
// also accepted (e.g. for scripts).
import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createCookieClient } from "@/utils/supabase/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function bearerToken(request) {
  const h = request.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

/**
 * Returns { ok: true, user, supabase } or { ok: false, status, error }.
 * 401 = not signed in / invalid token, 403 = signed in but not on the allow-list.
 * `supabase` is a client acting as that user, so RLS applies to any reads.
 */
export async function requireOwner(request) {
  if (!supabaseUrl || !supabaseKey) return { ok: false, status: 500, error: "server_misconfigured" };

  let supabase;
  let user = null;
  const token = bearerToken(request);

  if (token) {
    supabase = createSupabaseClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    // getUser(token) validates the JWT with Supabase Auth (not just decoding it).
    const { data, error } = await supabase.auth.getUser(token);
    if (!error) user = data?.user ?? null;
  } else {
    supabase = await createCookieClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error) user = data?.user ?? null;
  }

  if (!user) return { ok: false, status: 401, error: "unauthorized" };

  const { data: allowed, error } = await supabase.rpc("is_owner");
  if (error) {
    console.error("[auth] is_owner() failed", error.message);
    return { ok: false, status: 403, error: "forbidden" };
  }
  if (!allowed) return { ok: false, status: 403, error: "forbidden" };
  return { ok: true, user, supabase };
}
