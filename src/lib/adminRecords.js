// Form state <-> database payloads for the admin add/edit flow (all media types).
// Pure functions: safe to import on server or client.
import { PLATFORMS, mediaTypeOf } from "@/lib/media";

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
    // video + games
    title: "",
    creator: "",
    // shared
    year: "",
    quantity: 1,
    cost_cents: "",
    format: type === "music" ? "LP" : type === "video" ? "Blu-ray" : "",
    notes: "",
    is_favorite: false,
    is_wishlist: false,
    cover_url: "",
    edition: "",
    location: "",
    condition: "",
    lent_to: "",
    // video
    sub_type: type === "video" ? "movie" : "",
    tmdb_id: "",
    tmdb_type: "",
    hdr: "",
    audio: "",
    region: "",
    disc_count: "",
    seasons: "",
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
    else if (key === "quantity") out[key] = v ?? 1;
    else out[key] = v == null ? "" : String(v);
  }
  out.id = r.id;
  out.media_type = type;
  // Rows saved before this flow only have artist/album.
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

/** Returns an error message for the form, or "" if it can be saved. */
export function validateForm(f) {
  if (f.media_type === "music") {
    if (!text(f.artist) || !text(f.album)) return "Artist and album are required.";
  } else if (!text(f.title)) {
    return "Title is required.";
  }
  if (f.media_type === "game" && !text(f.platform)) return "Choose a platform.";
  if (f.year && int(f.year) == null) return "Year must be a number.";
  return "";
}

/**
 * Build the insert/update payload. Only columns that belong to the media type are sent.
 * `artist` and `album` are NOT NULL in the table (and older screens read them), so video and
 * game rows mirror creator → artist and title → album.
 */
export function buildPayload(f) {
  const type = f.media_type;
  const common = {
    media_type: type,
    year: int(f.year),
    quantity: int(f.quantity) ?? 1,
    cost_cents: int(f.cost_cents),
    notes: text(f.notes),
    is_favorite: !!f.is_favorite,
    is_wishlist: !!f.is_wishlist,
    cover_url: text(f.cover_url),
    edition: text(f.edition),
    location: text(f.location),
    condition: text(f.condition),
    lent_to: text(f.lent_to),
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
      is_special: !!f.is_special,
      media_grade: text(f.media_grade),
      sleeve_grade: text(f.sleeve_grade),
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
    };
  }

  return {
    ...common,
    ...mirrored,
    platform: text(f.platform),
    play_status: ["unplayed", "playing", "finished"].includes(f.play_status) ? f.play_status : "unplayed",
    igdb_id: int(f.igdb_id),
  };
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
