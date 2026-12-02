// src/lib/media.js
// Shared vocabulary for the Vault catalogue. Safe to import on server or client.

export const CATEGORIES = [
  { id: "music", label: "Music", prefix: "MU" },
  { id: "video", label: "Video", prefix: "VI" },
  { id: "game", label: "Games", prefix: "GA" },
];

// Format *groups* used for filters and stats. Stored music formats are granular
// ("LP", "EP", "7-inch single", …), so use formatGroup() to map a row onto a group.
export const FORMATS = {
  music: ["Vinyl", "CD", "Cassette"],
  video: ["4K UHD", "Blu-ray", "DVD"],
  game: ["Standard", "Collector's", "Limited"],
};

/**
 * Map a stored music format onto a FORMATS.music group.
 * Existing data uses "LP" (also the column default), "EP", "7-inch single" and blanks:
 * all of those are vinyl. Unknown values fall back to "Vinyl" since this began as a vinyl catalogue.
 */
export function musicFormatGroup(format) {
  const f = String(format || "").trim().toLowerCase();
  if (/\bcd\b|compact disc/.test(f)) return "CD";
  if (/cassette|\btape\b/.test(f)) return "Cassette";
  return "Vinyl";
}

// Video combo packs are stored in one `format` value, e.g. "4K UHD + Blu-ray + Digital".
// These are the parts the Add form offers, in the order they're written.
export const VIDEO_FORMATS = ["4K UHD", "Blu-ray", "3D Blu-ray", "DVD", "Digital"];
const FORMAT_JOIN = " + ";

/** "4K UHD + Blu-ray" → ["4K UHD", "Blu-ray"]. */
export function formatParts(format) {
  return String(format || "")
    .split("+")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** ["Digital", "4K UHD"] → "4K UHD + Digital" (known parts in VIDEO_FORMATS order, others after). */
export function joinFormats(parts) {
  const rank = (p) => {
    const i = VIDEO_FORMATS.indexOf(p);
    return i === -1 ? VIDEO_FORMATS.length : i;
  };
  return [...new Set(parts.filter(Boolean))].sort((a, b) => rank(a) - rank(b)).join(FORMAT_JOIN);
}

/** Does this item include a format? (A "4K UHD + Blu-ray" combo has both.) */
export function hasFormat(r, format) {
  const f = String(format || "").trim().toLowerCase();
  if (!f) return true;
  if (mediaTypeOf(r) === "music") return musicFormatGroup(r?.format).toLowerCase() === f;
  return formatParts(r?.format).some((p) => p.toLowerCase() === f);
}

// Labels / distributors offered for video (free text is fine too).
export const VIDEO_LABELS = [
  "Criterion Collection",
  "GKIDS",
  "Arrow Video",
  "A24",
  "Shout! Factory",
  "Kino Lorber",
  "Vinegar Syndrome",
  "Eureka",
  "Severin Films",
  "Second Sight",
  "88 Films",
  "Umbrella Entertainment",
  "StudioCanal",
  "Crunchyroll",
  "Discotek Media",
];

/** Short card tag for a label, e.g. Criterion + spine 1234 → "CC #1234". */
export function labelTag(r) {
  const label = String(r?.label || "").trim();
  if (!label) return null;
  const spine = String(r?.spine_number || "").trim();
  const short = /^criterion/i.test(label) ? "CC" : label.replace(/\s+(collection|video|entertainment|films|media)$/i, "").toUpperCase();
  return spine ? `${short} #${spine}` : short;
}

/** Format group for any item: music is grouped, video/game formats are stored as-is. */
export function formatGroup(r) {
  return mediaTypeOf(r) === "music" ? musicFormatGroup(r?.format) : r?.format || "";
}

export const VIDEO_TYPES = [
  { id: "movie", label: "Movies" },
  { id: "tv", label: "TV" },
];

export const PLATFORMS = ["PS5", "PS4", "Switch 2", "Switch", "Xbox Series X|S", "Xbox One", "PC"];

// Case proportions (width / height) and top-band colour for game covers.
export const PLATFORM_CASE = {
  PS5: { ratio: 0.79, width: "100%", band: "#2a5bd7" },
  PS4: { ratio: 0.79, width: "100%", band: "#2a5bd7" },
  "Switch 2": { ratio: 0.62, width: "80%", band: "#e4000f" },
  Switch: { ratio: 0.62, width: "80%", band: "#e4000f" },
  "Xbox Series X|S": { ratio: 0.79, width: "100%", band: "#107c10" },
  "Xbox One": { ratio: 0.79, width: "100%", band: "#107c10" },
  PC: { ratio: 0.79, width: "100%", band: "#5c574e" },
};

export const PLAY_STATUSES = [
  { id: "unplayed", label: "Unplayed" },
  { id: "playing", label: "Playing" },
  { id: "finished", label: "Finished" },
];

export const GRADES = ["M", "NM", "VG+", "VG", "G+", "G", "F", "P"]; // Goldmine scale

/** Rows written before the migration have no media_type: treat them as music. */
export const mediaTypeOf = (r) => r?.media_type || "music";

// `||` rather than `??` so empty strings saved by a form fall back too.
export const displayTitle = (r) => r?.title || r?.album || "Untitled";
export const displayCreator = (r) => r?.creator || r?.artist || "";

/** The name an item is alphabetised by: artist for music, title for video/games. */
export const sortName = (r) => (mediaTypeOf(r) === "music" ? displayCreator(r) : displayTitle(r));

/** sortName without a leading "The ", for A–Z ordering and the jump bar. */
export const alphaKey = (r) => sortName(r).replace(/^the\s+/i, "").trim();

/** Cover aspect ratio for a card, as a CSS value. */
export function coverRatio(r) {
  const t = mediaTypeOf(r);
  if (t === "music") return "1 / 1";
  if (t === "video") return "2 / 3";
  return String(PLATFORM_CASE[r?.platform]?.ratio ?? 0.79);
}

/** Subtitle under a card title, e.g. "Miles Davis" or "Denis Villeneuve, 2024". */
export function cardSubtitle(r) {
  const t = mediaTypeOf(r);
  const who = displayCreator(r);
  if (t === "music") return who;
  return [who, r?.year].filter(Boolean).join(", ");
}

/** Right side of the mono meta row, e.g. "1959 · Vinyl", "Film · 4K UHD", "PS5". */
export function cardMeta(r) {
  const t = mediaTypeOf(r);
  if (t === "music") return [r?.year, r?.format].filter(Boolean).join(" · ");
  if (t === "video") return [r?.sub_type === "tv" ? "TV" : "Film", r?.format].filter(Boolean).join(" · ");
  return r?.platform || "";
}

/**
 * Catalogue numbers (MU–0001, VI–0001, GA–0001), derived in the UI rather than stored.
 * Pass ALL items (not a filtered subset) so numbers stay stable while filtering.
 * Returns a Map of id → catalogue number.
 */
export function catalogNumbers(allItems) {
  const map = new Map();
  for (const cat of CATEGORIES) {
    allItems
      .filter((r) => mediaTypeOf(r) === cat.id && !r.is_wishlist)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || String(a.id).localeCompare(String(b.id)))
      .forEach((r, i) => map.set(r.id, `${cat.prefix}–${String(i + 1).padStart(4, "0")}`));
  }
  return map;
}

/**
 * First letter for the A–Z bar (artist for music, title otherwise), ignoring a leading "The ".
 * Accents are folded (É → E). Non-letters go under "#".
 */
export function indexLetter(r) {
  const c = alphaKey(r).normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
}
