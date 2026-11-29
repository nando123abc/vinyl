// Cover helpers shared by server and client components (no React, no "use client").
import { PLATFORM_CASE } from "@/lib/media";

export const DEFAULT_CASE = { ratio: 0.79, width: "100%", band: "#5c574e" };

/** Case proportions + band colour for a game's platform. */
export const gameCaseOf = (r) => PLATFORM_CASE[r?.platform] || DEFAULT_CASE;

/** Old http Cover Art Archive URLs are upgraded to https (same as the previous catalogue). */
export function normalizeCoverUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  try {
    const url = new URL(rawUrl);
    if (url.hostname === "coverartarchive.org" && url.protocol === "http:") url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
}
