// Form state <-> database payloads for Add / Edit (all media types).
// Pure functions: safe to import on server or client.
import { PLATFORMS, formatGroup, mediaTypeOf, musicFormatGroup } from "@/lib/media";

/** Blank form for a media type. Strings for inputs, booleans for checkboxes. */
export function emptyForm(type) {
  return {
    id: "",
    media_type: type,
    // music
    artist: "",
    album: "",
    genre: "",
    spotify_url: "",
    is_special: false,
    media_grade: "",
    sleeve_grade: "",
    musicbrainz_release_id: "",
    discogs_id: "",
    // what makes this copy special
    release_type: "official",
    variants: [],
    edition_number: "",
    // video + games
    title: "",
    creator: "",
    // shared
    year: "",
    quantity: "1",
    format: "",
    notes: "",
    is_favorite: false,
    is_wishlist: false,
    cover_url: "",
    edition: "",
    location: "",
    condition: "",
    lent_to: "",
    acquired_on: "",
    price_paid: "",
    purchased_from: "",
    // video
    sub_type: type === "video" ? "movie" : "",
    tmdb_id: "",
    tmdb_type: "",
    hdr: "",
    audio: "",
    region: "",
    disc_count: "",
    seasons: "",
    label: "",
    spine_number: "",
    // print
    isbn: "",
    issue: "",
    openlibrary_id: "",
    // games
    platform: "",
    play_status: type === "game" ? "unplayed" : "",
    igdb_id: "",
  };
}

/** Load a database row into form state (nulls become empty strings). */
export function recordToForm(r) {
  const type = mediaTypeOf(r);
  const base = emptyForm(type);
  const out = { ...base };
  for (const key of Object.keys(base)) {
    const v = r[key];
    if (typeof base[key] === "boolean") out[key] = !!v;
    else if (Array.isArray(base[key])) out[key] = Array.isArray(v) ? v.filter(Boolean) : [];
    else out[key] = v == null ? "" : String(v);
  }
  if (!["official", "unofficial", "reproduction", "promo"].includes(out.release_type)) out.release_type = "official";
  out.id = r.id;
  out.media_type = type;
  if (!out.quantity) out.quantity = "1";
  // Older rows only have the classic admin's cost in cents.
  if (!out.price_paid && r.cost_cents != null) out.price_paid = (Number(r.cost_cents) / 100).toFixed(2);
  if (out.acquired_on) out.acquired_on = out.acquired_on.slice(0, 10);
  // Rows saved before media types only have artist/album.
  if (type !== "music") {
    out.title = out.title || r.album || "";
    out.creator = out.creator || r.artist || "";
  }
  return out;
}

const text = (v) => {
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
};
const int = (v) => {
  if (v == null || String(v).trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
};
const money = (v) => {
  if (v == null || String(v).trim() === "") return null;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};
const isUrl = (v) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
};

/** Field-level validation. Returns { field: message }; empty object = OK. */
export function validateForm(f) {
  const e = {};
  if (f.media_type === "music") {
    if (!text(f.artist)) e.artist = "Artist is required.";
    if (!text(f.album)) e.album = "Album is required.";
    if (!text(f.format)) e.format = "Choose a format.";
  } else {
    if (!text(f.title)) e.title = "Title is required.";
    if (f.media_type === "video" && !text(f.format)) e.format = "Choose a format.";
    if (f.media_type === "game" && !text(f.platform)) e.platform = "Choose a platform.";
    if (f.media_type === "print" && !text(f.format)) e.format = "Choose a format.";
    if (f.media_type === "print" && text(f.isbn) && !/^[0-9Xx-]{10,17}$/.test(String(f.isbn).replace(/\s/g, ""))) e.isbn = "ISBNs are 10 or 13 digits.";
  }
  if (text(f.year) && (int(f.year) == null || int(f.year) < 1800 || int(f.year) > 2100)) e.year = "Enter a year like 1999.";
  if (text(f.quantity) && (int(f.quantity) == null || int(f.quantity) < 1)) e.quantity = "At least 1.";
  if (text(f.disc_count) && (int(f.disc_count) == null || int(f.disc_count) < 1)) e.disc_count = "Enter a number.";
  if (text(f.price_paid) && (money(f.price_paid) == null || money(f.price_paid) < 0)) e.price_paid = "Enter an amount like 24.99.";
  if (text(f.acquired_on) && !/^\d{4}-\d{2}-\d{2}$/.test(f.acquired_on)) e.acquired_on = "Use a date.";
  if (text(f.spotify_url) && !isUrl(f.spotify_url)) e.spotify_url = "Paste a full link (https://…).";
  if (text(f.cover_url) && !isUrl(f.cover_url)) e.cover_url = "Paste a full image link (https://…).";
  return e;
}

/**
 * Build the insert/update payload. Only columns that belong to the media type are sent.
 * `artist` and `album` are NOT NULL in the table (and older screens read them), so video and
 * game rows mirror creator → artist and title → album.
 */
export function buildPayload(f) {
  const type = f.media_type;
  const price = money(f.price_paid);
  const variants = [...new Set((Array.isArray(f.variants) ? f.variants : []).map((v) => String(v).trim()).filter(Boolean))].slice(0, 20);
  const special = variants.length > 0 || (f.release_type && f.release_type !== "official") || !!f.is_special;
  const common = {
    media_type: type,
    year: int(f.year),
    quantity: int(f.quantity) ?? 1,
    notes: text(f.notes),
    is_favorite: !!f.is_favorite,
    is_wishlist: !!f.is_wishlist,
    cover_url: text(f.cover_url),
    edition: text(f.edition),
    location: text(f.location),
    condition: text(f.condition),
    lent_to: text(f.lent_to),
    acquired_on: text(f.acquired_on),
    price_paid: price,
    purchased_from: text(f.purchased_from),
    release_type: ["official", "unofficial", "reproduction", "promo"].includes(f.release_type) ? f.release_type : "official",
    variants: variants,
    edition_number: text(f.edition_number),
    // The classic "Special" flag follows the copy details (or stays on if set by the classic admin).
    is_special: special,
    // Keep the classic admin's cost (cents) in sync so its spend figures stay right.
    cost_cents: price == null ? null : Math.round(price * 100),
    // `format` always sent: the column defaults to 'LP', which is wrong for video/games.
    format: text(f.format),
  };

  if (type === "music") {
    return {
      ...common,
      artist: String(f.artist).trim(),
      album: String(f.album).trim(),
      genre: text(f.genre),
      spotify_url: text(f.spotify_url),
      media_grade: text(f.media_grade),
      sleeve_grade: text(f.sleeve_grade),
      musicbrainz_release_id: text(f.musicbrainz_release_id),
      discogs_id: int(f.discogs_id),
    };
  }

  const title = String(f.title).trim();
  const creator = text(f.creator);
  const mirrored = { title, creator, album: title, artist: creator || "" };

  if (type === "video") {
    const subType = f.sub_type === "tv" ? "tv" : "movie";
    const tmdbId = int(f.tmdb_id);
    return {
      ...common,
      ...mirrored,
      sub_type: subType,
      tmdb_id: tmdbId,
      tmdb_type: tmdbId ? text(f.tmdb_type) || subType : null,
      hdr: text(f.hdr),
      audio: text(f.audio),
      region: text(f.region),
      disc_count: int(f.disc_count),
      seasons: subType === "tv" ? text(f.seasons) : null,
      label: text(f.label),
      spine_number: text(f.spine_number)?.replace(/^#\s*/, "") ?? null,
    };
  }

  if (type === "print") {
    return {
      ...common,
      ...mirrored,
      label: text(f.label), // publisher
      isbn: text(f.isbn)?.replace(/[\s-]/g, "").toUpperCase() ?? null,
      issue: text(f.issue),
      openlibrary_id: text(f.openlibrary_id),
    };
  }

  return {
    ...common,
    ...mirrored,
    label: text(f.label), // publisher (mostly for board and card games)
    platform: text(f.platform),
    play_status: ["unplayed", "playing", "finished"].includes(f.play_status) ? f.play_status : "unplayed",
    igdb_id: int(f.igdb_id),
  };
}

/**
 * Duplicate check: same external id and same format (or platform) already in the vault.
 * Returns the first match, or null. `rows` are the owner's records.
 */
export function findDuplicate(f, rows) {
  const type = f.media_type;
  const sameFormat = (r) =>
    type === "game"
      ? (r.platform || "") === (f.platform || "")
      : type === "music"
        ? formatGroup(r) === musicFormatGroup(f.format)
        : (r.format || "") === (f.format || "");
  return (
    rows.find((r) => {
      if (r.id === f.id || mediaTypeOf(r) !== type) return false;
      if (type === "music") {
        const sameRelease =
          (f.discogs_id && String(r.discogs_id) === String(f.discogs_id)) ||
          (f.musicbrainz_release_id && r.musicbrainz_release_id === f.musicbrainz_release_id);
        return sameRelease && sameFormat(r);
      }
      if (type === "video") return f.tmdb_id && String(r.tmdb_id) === String(f.tmdb_id) && sameFormat(r);
      if (type === "print") {
        const isbn = String(f.isbn || "").replace(/[\s-]/g, "").toUpperCase();
        // Comics share a work id across issues, so an issue number must match too.
        const sameWork = f.openlibrary_id && r.openlibrary_id === f.openlibrary_id && (r.issue || "") === (f.issue || "");
        return ((isbn && r.isbn === isbn) || sameWork) && sameFormat(r);
      }
      return f.igdb_id && String(r.igdb_id) === String(f.igdb_id) && sameFormat(r);
    }) || null
  );
}

// IGDB platform abbreviations → the names used in this catalogue (PLATFORMS in media.js).
const IGDB_PLATFORM_MAP = {
  PS5: "PS5",
  PS4: "PS4",
  "Switch 2": "Switch 2",
  Switch: "Switch",
  "Series X|S": "Xbox Series X|S",
  "Xbox Series X|S": "Xbox Series X|S",
  XONE: "Xbox One",
  "Xbox One": "Xbox One",
  PC: "PC",
  "PC (Microsoft Windows)": "PC",
};

/** Map an IGDB result's platforms onto known platforms, in PLATFORMS order. */
export function mapIgdbPlatforms(platforms = []) {
  const mapped = new Set(platforms.map((p) => IGDB_PLATFORM_MAP[p]).filter(Boolean));
  return PLATFORMS.filter((p) => mapped.has(p));
}
