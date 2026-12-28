import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { RECORDS_TABLE } from "@/lib/db";

// Daily keep-alive, called by the Vercel cron in vercel.json.
// Supabase pauses free projects after about a week with no database activity; one tiny read a
// day prevents that. It uses the public key, so row-level security still applies (it reads
// nothing private: signed out, the query just returns no rows, but it still reaches Postgres).
//
// Vercel sends `Authorization: Bearer <CRON_SECRET>` when CRON_SECRET is set in the project's
// environment variables. Without that secret the route refuses to run.
export const dynamic = "force-dynamic";

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ ok: false, error: "CRON_SECRET is not set" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { error } = await supabase.from(RECORDS_TABLE).select("id").limit(1);
  // A Postgres error (it has a code, e.g. 42501 "permission denied" from a row policy) still means
  // the query reached the database, which is all this needs. Only a failed connection is a failure.
  if (error && !error.code) return NextResponse.json({ ok: false, error: error.message }, { status: 502 });
  return NextResponse.json({ ok: true, at: new Date().toISOString(), ...(error ? { note: error.code } : {}) });
}
