"use server";
// Server actions for Add / Edit / Manage. Every write runs as the signed-in user (cookie
// session), so row-level security applies, and is also scoped to owner_id = that user.
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { getUser } from "@/lib/auth";
import { RECORDS_TABLE } from "@/lib/db";
import { buildPayload, findDuplicate, validateForm } from "@/lib/adminRecords";
import { TYPE_IDS, mediaTypeOf } from "@/lib/media";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BULK = 500;

async function session() {
  const user = await getUser();
  if (!user) return null;
  return { user, supabase: await createClient() };
}

function revalidate(ids = []) {
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/admin/manage");
  for (const id of ids) revalidatePath(`/item/${id}`);
}

const FORMAT_LABEL = (f) => (f.media_type === "game" ? f.platform : f.format) || "that format";

/**
 * Create or update one item from the Add/Edit form.
 * Returns { ok: true, id } or { ok: false, errors } / { ok: false, duplicate } / { ok: false, error }.
 */
export async function saveItem(form, { allowDuplicate = false } = {}) {
  const s = await session();
  if (!s) return { ok: false, error: "Your session has expired. Sign in again." };
  if (!form || !TYPE_IDS.includes(form.media_type)) return { ok: false, error: "Choose what you're adding." };

  const errors = validateForm(form);
  if (Object.keys(errors).length) return { ok: false, errors };

  const editing = !!form.id;
  if (editing && !UUID_RE.test(form.id)) return { ok: false, error: "Unknown item." };

  // Duplicate warning: same external id + same format/platform already in this vault.
  if (!allowDuplicate) {
    const { data: rows } = await s.supabase
      .from(RECORDS_TABLE)
      .select("id,media_type,format,platform,musicbrainz_release_id,discogs_id,tmdb_id,igdb_id,isbn,issue,openlibrary_id")
      .eq("owner_id", s.user.id);
    const dup = findDuplicate(form, rows || []);
    if (dup) {
      return {
        ok: false,
        duplicate: {
          id: dup.id,
          message: `You already own this on ${FORMAT_LABEL(form)}. Add another copy?`,
        },
      };
    }
  }

  const payload = buildPayload(form);
  if (editing) {
    // The type is fixed once created.
    delete payload.media_type;
    const { data, error } = await s.supabase
      .from(RECORDS_TABLE)
      .update(payload)
      .eq("id", form.id)
      .eq("owner_id", s.user.id)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "That item wasn't found in your vault." };
    revalidate([form.id]);
    return { ok: true, id: form.id };
  }

  const { data, error } = await s.supabase
    .from(RECORDS_TABLE)
    .insert({ ...payload, owner_id: s.user.id })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidate([data.id]);
  return { ok: true, id: data.id };
}

function cleanIds(ids) {
  return [...new Set((Array.isArray(ids) ? ids : []).filter((x) => UUID_RE.test(String(x))))].slice(0, MAX_BULK);
}

/** Bulk/single updates from Manage. Only whitelisted fields. */
export async function updateItems(ids, patch) {
  const s = await session();
  if (!s) return { ok: false, error: "Your session has expired. Sign in again." };
  const list = cleanIds(ids);
  if (!list.length) return { ok: false, error: "Nothing selected." };

  const update = {};
  if ("location" in patch) update.location = String(patch.location ?? "").trim().slice(0, 120) || null;
  if ("is_favorite" in patch) update.is_favorite = !!patch.is_favorite;
  if ("is_wishlist" in patch) update.is_wishlist = !!patch.is_wishlist;
  if (!Object.keys(update).length) return { ok: false, error: "Nothing to change." };

  const { data, error } = await s.supabase
    .from(RECORDS_TABLE)
    .update(update)
    .in("id", list)
    .eq("owner_id", s.user.id)
    .select("id");
  if (error) return { ok: false, error: error.message };
  revalidate(list);
  return { ok: true, count: data?.length || 0 };
}

export async function deleteItems(ids) {
  const s = await session();
  if (!s) return { ok: false, error: "Your session has expired. Sign in again." };
  const list = cleanIds(ids);
  if (!list.length) return { ok: false, error: "Nothing selected." };
  const { data, error } = await s.supabase
    .from(RECORDS_TABLE)
    .delete()
    .in("id", list)
    .eq("owner_id", s.user.id)
    .select("id");
  if (error) return { ok: false, error: error.message };
  revalidate(list);
  return { ok: true, count: data?.length || 0 };
}

/** Copy an item (new id, timestamps reset). */
export async function duplicateItem(id) {
  const s = await session();
  if (!s) return { ok: false, error: "Your session has expired. Sign in again." };
  if (!UUID_RE.test(String(id))) return { ok: false, error: "Unknown item." };
  const { data: row, error } = await s.supabase
    .from(RECORDS_TABLE)
    .select("*")
    .eq("id", id)
    .eq("owner_id", s.user.id)
    .maybeSingle();
  if (error || !row) return { ok: false, error: error?.message || "That item wasn't found in your vault." };
  const copy = { ...row };
  for (const k of ["id", "created_at", "updated_at"]) delete copy[k];
  copy.owner_id = s.user.id;
  copy.media_type = mediaTypeOf(row);
  const { data, error: insertError } = await s.supabase.from(RECORDS_TABLE).insert(copy).select("id").single();
  if (insertError) return { ok: false, error: insertError.message };
  revalidate([data.id]);
  return { ok: true, id: data.id };
}

/** Save which collections this account uses (Settings and first-sign-in setup). */
export async function saveCollections(types) {
  const s = await session();
  if (!s) return { ok: false, error: "Your session has expired. Sign in again." };
  const enabled = TYPE_IDS.filter((t) => Array.isArray(types) && types.includes(t));
  if (!enabled.length) return { ok: false, error: "Pick at least one collection." };
  const { error } = await s.supabase
    .from("profiles")
    .upsert({ user_id: s.user.id, enabled_types: enabled, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, enabled };
}
