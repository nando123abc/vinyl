// Server-side reads of the records table over Supabase REST with the publishable key.
// Only columns granted to `anon` may be selected here (never cost_cents).
import "server-only";
import { cache } from "react";
import { RECORDS_TABLE } from "@/lib/db";

// Columns the site has always read. Kept separate so the legacy fallback works.
export const LEGACY_COLUMNS = [
  "id",
  "artist",
  "album",
  "year",
  "quantity",
  "format",
  "notes",
  "is_special",
  "is_favorite",
  "cover_url",
  "spotify_url",
  "musicbrainz_release_id",
  "created_at",
  "updated_at",
];

// genre was always readable by anon; the rest arrive with 20261129_add_media_types.sql.
export const LIST_COLUMNS = [
  ...LEGACY_COLUMNS,
  "genre",
  "media_type",
  "sub_type",
  "title",
  "creator",
  "platform",
  "play_status",
  "is_wishlist",
  "location",
  "tmdb_id",
  "igdb_id",
];

export const DETAIL_COLUMNS = [
  ...LIST_COLUMNS,
  "edition",
  "condition",
  "lent_to",
  "media_grade",
  "sleeve_grade",
  "hdr",
  "audio",
  "region",
  "disc_count",
  "seasons",
  "tmdb_type",
];

function config() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !publicKey) return null;
  const headers = { apikey: publicKey };
  // Publishable keys are not JWTs; only send Bearer when the key is JWT-like.
  if (publicKey.startsWith("eyJ")) headers.Authorization = `Bearer ${publicKey}`;
  return { url: `${supabaseUrl}/rest/v1/${RECORDS_TABLE}`, headers };
}

/**
 * GET the records table with a PostgREST query string.
 * Returns { data } on success, or { error, status } (never throws).
 */
export async function restSelect(query) {
  const cfg = config();
  if (!cfg) return { error: "Supabase environment variables are missing.", status: 0 };
  try {
    const res = await fetch(`${cfg.url}?${query}`, { headers: cfg.headers, cache: "no-store" });
    if (res.ok) return { data: await res.json() };
    let message = "";
    try {
      message = (await res.json())?.message || "";
    } catch {
      message = "";
    }
    return { error: message || `Supabase API returned ${res.status}.`, status: res.status };
  } catch (err) {
    console.error("[recordsRest] Failed to reach Supabase", err);
    return { error: "unable to reach Supabase.", status: 0 };
  }
}

/**
 * Select with the given columns; if that fails with a 4xx (columns missing or not granted
 * because the migration hasn't run on this database), retry with the legacy columns.
 */
export async function selectWithFallback(columns, rest) {
  const q = (cols) => `select=${cols.join(",")}${rest ? `&${rest}` : ""}`;
  let result = await restSelect(q(columns));
  if (result.error && result.status >= 400 && result.status < 500) {
    console.error("[recordsRest] Extended select failed, retrying with legacy columns", result.status, result.error);
    result = await restSelect(q(LEGACY_COLUMNS));
  }
  return result;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One record by id, or null. Cached per request so metadata + page share one fetch. */
export const getRecord = cache(async (id) => {
  if (!UUID_RE.test(String(id))) return { record: null };
  const { data, error } = await selectWithFallback(DETAIL_COLUMNS, `id=eq.${id}&limit=1`);
  if (error) return { record: null, error };
  return { record: Array.isArray(data) ? data[0] || null : null };
});

/** Minimal rows needed to derive catalogue numbers (MU–0001 …). */
export const getCatalogIndex = cache(async () => {
  let { data, error } = await restSelect("select=id,media_type,is_wishlist,created_at");
  if (error) ({ data, error } = await restSelect("select=id,created_at"));
  return Array.isArray(data) ? data : [];
});
