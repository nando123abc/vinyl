// Server-side reads of the records table with the signed-in user's session (cookie client),
// so row-level security sees the real user. Every read is also filtered to the user's own
// rows (owner_id), which keeps vaults separate even before the RLS lock-down runs.
// Never call these for signed-out visitors.
import "server-only";
import { cache } from "react";
import { RECORDS_TABLE } from "@/lib/db";
import { createClient } from "@/utils/supabase/server";
import { getUser } from "@/lib/auth";
import { CATEGORIES } from "@/lib/media";

// Columns the site has always read.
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

// From 20261129_add_media_types.sql (+ genre, which always existed).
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
  // for the ?todo= "needs attention" filters
  "media_grade",
  "lent_to",
  // From 20261201_copy_details_profiles.sql: special-copy tags on cards
  "release_type",
  "variants",
  "edition_number",
  // for the "No price recorded" filter
  "price_paid",
  "cost_cents",
  // From 20261202_video_label.sql: "CC #1234" / "GKIDS" tags on cards, label search
  "label",
  "spine_number",
  // From 20261203_print_category.sql: issue on Read cards, ISBN search
  "isbn",
  "issue",
];

export const DETAIL_COLUMNS = [
  ...LIST_COLUMNS,
  "edition",
  "condition",
  "sleeve_grade",
  "hdr",
  "audio",
  "region",
  "disc_count",
  "seasons",
  "tmdb_type",
  // From 20261130_accounts.sql
  "acquired_on",
  // From 20261201_copy_details_profiles.sql
  "discogs_id",
  "purchased_from",
  "openlibrary_id",
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Base query for the current user's rows. Returns { supabase, user } or null if signed out. */
async function ownerScope() {
  const user = await getUser();
  if (!user) return null;
  return { supabase: await createClient(), user };
}

/** All of the current user's records for the catalogue. Returns { data, error }. */
export async function listRecords(columns = LIST_COLUMNS) {
  const scope = await ownerScope();
  if (!scope) return { data: [], error: null };
  const { data, error } = await scope.supabase
    .from(RECORDS_TABLE)
    .select(columns.join(","))
    .eq("owner_id", scope.user.id)
    .order("artist", { ascending: true });
  if (error) console.error("[records] list failed:", error.message);
  return { data: data || [], error: error ? error.message : null };
}

/** One of the current user's records by id, or null. Cached per request. */
export const getRecord = cache(async (id) => {
  if (!UUID_RE.test(String(id))) return { record: null };
  const scope = await ownerScope();
  if (!scope) return { record: null };
  const { data, error } = await scope.supabase
    .from(RECORDS_TABLE)
    .select(DETAIL_COLUMNS.join(","))
    .eq("id", id)
    .eq("owner_id", scope.user.id)
    .maybeSingle();
  if (error) {
    console.error("[records] get failed:", error.message);
    return { record: null, error: error.message };
  }
  return { record: data || null };
});

/** Minimal rows to derive the current user's catalogue numbers (LI–0001 …). */
export const getCatalogIndex = cache(async () => {
  const scope = await ownerScope();
  if (!scope) return [];
  const { data } = await scope.supabase
    .from(RECORDS_TABLE)
    .select("id,media_type,is_wishlist,created_at")
    .eq("owner_id", scope.user.id);
  return data || [];
});

/** Every stored column of one of the current user's records (for the edit form), or null. */
export async function getFullRecord(id) {
  if (!UUID_RE.test(String(id))) return null;
  const scope = await ownerScope();
  if (!scope) return null;
  const { data, error } = await scope.supabase
    .from(RECORDS_TABLE)
    .select("*")
    .eq("id", id)
    .eq("owner_id", scope.user.id)
    .maybeSingle();
  if (error) console.error("[records] full get failed:", error.message);
  return data || null;
}

/** Next catalogue number per type (LI–0077 …) and the shelf locations already in use. */
export async function getFormContext() {
  const { data } = await listRecords(["id", "media_type", "is_wishlist", "created_at", "location"]);
  const owned = data.filter((r) => !r.is_wishlist);
  const next = {};
  for (const { id, prefix } of CATEGORIES) {
    const n = owned.filter((r) => (r.media_type || "music") === id).length + 1;
    next[id] = `${prefix}–${String(n).padStart(4, "0")}`;
  }
  const locations = [...new Set(data.map((r) => r.location).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return { next, locations, rows: data };
}
