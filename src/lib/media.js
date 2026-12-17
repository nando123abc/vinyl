// src/lib/media.js
// Shared vocabulary for the Vault catalogue. Safe to import on server or client.

// Ids are what's stored in records.media_type (they predate these names and stay as they are).
// `label` is the shelf name everywhere in the UI; `noun` is the thing itself ("About the record").
export const CATEGORIES = [
  { id: "music", label: "Audio", prefix: "AU", noun: "release", note: "Vinyl, CDs, cassettes" },
  { id: "video", label: "Video", prefix: "VI", noun: "title", note: "4K UHD, Blu-ray, DVD, VHS — films and TV" },
  { id: "game", label: "Games", prefix: "GA", noun: "game", note: "Video games, board games, card games" },
  { id: "print", label: "Print", prefix: "PR", noun: "book", note: "Books, comics, manga, magazines" },
];
export const TYPE_IDS = CATEGORIES.map((c) => c.id);

/**
 * A user's collections, biggest first (owned items, wishlist excluded). Ties, and empty
 * collections, keep the default order (Audio, Video, Games, Print).
 */
export function orderTypesByCount(types, rows) {
  const counts = new Map();
  for (const r of rows || []) {
    if (r.is_wishlist) continue;
    const t = r.media_type || "music";
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  const rank = (t) => TYPE_IDS.indexOf(t);
  return [...types].sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0) || rank(a) - rank(b));
}
export const typeLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || id;

// Format *groups* used for filters and stats. Stored music formats are granular
// ("LP", "EP", "7-inch single", …), so use formatGroup() to map a row onto a group.
export const FORMATS = {
  music: ["Vinyl", "CD", "Cassette"],
  video: ["4K UHD", "Blu-ray", "DVD", "VHS"],
  game: ["Standard", "Collector's", "Limited"],
  print: ["Hardcover", "Paperback", "Comic", "Graphic novel", "Manga", "Magazine"],
};

// Everything the Add form offers for Print (FORMATS.print plus a few rarer ones).
export const PRINT_FORMATS = [...FORMATS.print, "Zine", "Art book"];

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
export const VIDEO_FORMATS = ["4K UHD", "Blu-ray", "3D Blu-ray", "DVD", "VHS", "LaserDisc", "Digital"];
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

export const VIDEO_GAME_PLATFORMS = ["PS5", "PS4", "Switch 2", "Switch", "Xbox Series X|S", "Xbox One", "PC"];
export const TABLETOP_PLATFORMS = ["Board game", "Card game", "Tabletop RPG"];
export const PLATFORMS = [...VIDEO_GAME_PLATFORMS, ...TABLETOP_PLATFORMS];
export const isTabletop = (r) => TABLETOP_PLATFORMS.includes(r?.platform);

// Case proportions (width / height) and top-band colour for game covers.
export const PLATFORM_CASE = {
  PS5: { ratio: 0.79, width: "100%", band: "#2a5bd7" },
  PS4: { ratio: 0.79, width: "100%", band: "#2a5bd7" },
  "Switch 2": { ratio: 0.62, width: "80%", band: "#e4000f" },
  Switch: { ratio: 0.62, width: "80%", band: "#e4000f" },
  "Xbox Series X|S": { ratio: 0.79, width: "100%", band: "#107c10" },
  "Xbox One": { ratio: 0.79, width: "100%", band: "#107c10" },
  PC: { ratio: 0.79, width: "100%", band: "#5c574e" },
  // Tabletop: no platform band; board-game boxes are roughly square.
  "Board game": { ratio: 1, width: "100%", band: null },
  "Card game": { ratio: 0.72, width: "80%", band: null },
  "Tabletop RPG": { ratio: 0.77, width: "100%", band: null },
};

// Cover proportions for Print by format (books default to 2 / 3).
const PRINT_RATIO = { Comic: "0.65", Magazine: "0.75", Manga: "0.68", "Art book": "0.8" };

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
  if (t === "print") return PRINT_RATIO[r?.format] || "2 / 3";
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
  if (t === "print") return [r?.format, r?.issue].filter(Boolean).join(" · ");
  return r?.platform || "";
}

/**
 * Catalogue numbers (AU–0001, VI–0001, GA–0001, PR–0001), derived in the UI rather than stored.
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
/** Title without a leading "The ", for the music "A–Z by title" sort. */
export const titleKey = (r) => displayTitle(r).replace(/^the\s+/i, "").trim();

export function indexLetter(r, byTitle = false) {
  const c = (byTitle ? titleKey(r) : alphaKey(r)).normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
}
