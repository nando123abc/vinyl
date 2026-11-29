// Server-side admin check for route handlers, mirroring what /admin does in the browser:
// a valid Supabase Auth session whose email is in the public.admins allowlist.
//
// /admin keeps its session in localStorage (supabase-js), not cookies, so callers send the
// access token as `Authorization: Bearer <token>`. A cookie session (@supabase/ssr) is
// accepted as a fallback.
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
 * Returns { ok: true, email } or { ok: false, status, error }.
 * 401 = not signed in / invalid token, 403 = signed in but not an admin.
 */
export async function requireAdmin(request) {
  if (!supabaseUrl || !supabaseKey) return { ok: false, status: 500, error: "server_misconfigured" };

  let supabase;
  let user = null;
  const token = bearerToken(request);

  if (token) {
    // Run the admins lookup as this user so RLS applies exactly as it does in /admin.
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

  const email = user?.email?.trim().toLowerCase();
  if (!email) return { ok: false, status: 401, error: "unauthorized" };

  const { data: admin, error } = await supabase
    .from("admins")
    .select("email")
    // Case-insensitive like /admin, with LIKE wildcards escaped so "_" in an email is literal.
    .ilike("email", email.replace(/[\\%_]/g, (c) => `\\${c}`))
    .maybeSingle();

  if (error) {
    console.error("[adminAuth] admins lookup failed", error.message);
    return { ok: false, status: 403, error: "forbidden" };
  }
  if (!admin) return { ok: false, status: 403, error: "forbidden" };
  return { ok: true, email };
}
