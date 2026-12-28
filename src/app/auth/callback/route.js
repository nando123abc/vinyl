// Email links (password reset) land here with ?code=…; exchange it for a cookie session,
// then continue to ?next= (same-site paths only).
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { safeNext } from "@/lib/auth";

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next") || "/");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    console.error("[auth/callback] exchange failed:", error.message);
  }
  return NextResponse.redirect(`${origin}/?auth_error=link`);
}
