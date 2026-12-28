// Per-account settings (public.profiles): which collections this person uses.
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getUser, safeNext } from "@/lib/auth";
import { TYPE_IDS } from "@/lib/media";

export const ALL_TYPES = TYPE_IDS;

/**
 * The signed-in user's profile: { enabled_types, exists }.
 * exists=false means a new account that hasn't picked its collections yet.
 * If the profiles table isn't there yet (migration not run), everything stays enabled.
 */
export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return { enabled_types: ALL_TYPES, exists: true };
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("enabled_types").eq("user_id", user.id).maybeSingle();
  if (error) {
    console.error("[profile] read failed (is 20261201_copy_details_profiles.sql applied?):", error.message);
    return { enabled_types: ALL_TYPES, exists: true };
  }
  if (!data) return { enabled_types: ALL_TYPES, exists: false };
  const types = ALL_TYPES.filter((t) => (data.enabled_types || []).includes(t));
  return { enabled_types: types.length ? types : ALL_TYPES, exists: true };
});

export async function getEnabledTypes() {
  return (await getProfile()).enabled_types;
}

/** New accounts pick their collections first ("What do you collect?"). */
export async function requireSetup(nextPath = "/") {
  const profile = await getProfile();
  if (!profile.exists) redirect(`/setup?next=${encodeURIComponent(safeNext(nextPath))}`);
  return profile;
}
