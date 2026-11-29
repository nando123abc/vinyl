"use client";
import { useState } from "react";
import Image from "next/image";
import { PLATFORM_CASE, displayTitle, mediaTypeOf } from "@/lib/media";

// Muted sleeve colours for items without artwork, picked deterministically per item.
const PLACEHOLDER_TONES = ["#3a3a32", "#2a3a4a", "#4a3a2e", "#3a2a3a", "#2f4a3a", "#4a2a2a", "#2a2a2a"];
const toneFor = (id) => {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PLACEHOLDER_TONES[h % PLACEHOLDER_TONES.length];
};

export const DEFAULT_CASE = { ratio: 0.79, width: "100%", band: "#5c574e" };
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

/**
 * Cover image with the right aspect ratio per media type, a titled placeholder when there's
 * no artwork, and the old recovery behaviour: if a stored music cover fails to load, look one
 * up once via /api/cover.
 *
 * `fillCase`: for games, ignore the platform's narrower case width (detail pages size the box).
 */
export default function CoverArt({ item, sizes, eager = false, large = false, fillCase = false, className = "" }) {
  const type = mediaTypeOf(item);
  const title = displayTitle(item);
  const [src, setSrc] = useState(() => normalizeCoverUrl(item.cover_url));
  const [broken, setBroken] = useState(false);
  const [recoveryTried, setRecoveryTried] = useState(false);

  const onError = async () => {
    setBroken(true);
    if (recoveryTried || type !== "music" || !item.artist || !item.album) return;
    setRecoveryTried(true);
    try {
      const p = new URLSearchParams({ artist: item.artist.trim(), album: item.album.trim() });
      const res = await fetch(`/api/cover?${p.toString()}`);
      if (!res.ok) return;
      const next = normalizeCoverUrl((await res.json().catch(() => null))?.image);
      if (next && next !== src) {
        setSrc(next);
        setBroken(false);
      }
    } catch {
      // Keep the placeholder.
    }
  };

  const showImage = src && !broken;
  const gameCase = type === "game" ? gameCaseOf(item) : null;
  const ratio = type === "music" ? "1 / 1" : type === "video" ? "2 / 3" : String(gameCase.ratio);
  const style = {
    aspectRatio: ratio,
    backgroundColor: showImage ? "#e8e3d8" : toneFor(item.id),
    ...(gameCase
      ? { width: fillCase ? "100%" : gameCase.width, borderTop: `${large ? 20 : 14}px solid ${gameCase.band}` }
      : null),
  };

  return (
    <div className={`relative overflow-hidden shadow-[0_1px_0_rgba(0,0,0,0.08)] ${className}`} style={style}>
      {showImage ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          className="object-cover"
          onError={onError}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-0 leading-[1.15] font-bold tracking-[-0.02em] text-white/90 ${
            large ? "p-6 text-[26px]" : "p-3.5 text-base md:p-4 md:text-lg"
          }`}
        >
          {title}
        </span>
      )}
    </div>
  );
}
