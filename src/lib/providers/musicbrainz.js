// MusicBrainz release lookup (server-only): label + tracklist grouped into sides.
// No key needed; MusicBrainz asks for a descriptive User-Agent and ~1 req/s, so results are
// cached for a day.
import "server-only";

const MB_BASE = "https://musicbrainz.org/ws/2";
// Same generic User-Agent as src/lib/coverResolver.js.
const USER_AGENT = "vinyl-vault/1.0 (email@example.com)";
const MBID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const musicBrainzReleaseUrl = (id) => `https://musicbrainz.org/release/${id}`;
export const musicBrainzSearchUrl = (artist, album) =>
  `https://musicbrainz.org/search?type=release&method=indexed&query=${encodeURIComponent(
    [album && `release:"${album}"`, artist && `artist:"${artist}"`].filter(Boolean).join(" AND ")
  )}`;

function formatLength(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Group tracks into sides. Vinyl releases often number tracks "A1", "B2": group by letter.
 * Otherwise one group per medium ("Disc 1", "Disc 2"), or a single "Tracklist".
 */
export function groupTracks(media = []) {
  const all = media.flatMap((m, mi) => (m.tracks || []).map((t) => ({ ...t, medium: mi })));
  if (all.length === 0) return [];

  const lettered = all.every((t) => /^[A-Z]{1,2}\d*$/i.test(String(t.number || "")));
  const groups = new Map();
  let running = 0;
  for (const t of all) {
    running += 1;
    const key = lettered
      ? `Side ${String(t.number).match(/^[A-Z]+/i)[0].toUpperCase()}`
      : media.length > 1
        ? `Disc ${t.medium + 1}`
        : "Tracklist";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ n: lettered ? String(t.number).toUpperCase() : String(running), title: t.title, len: formatLength(t.length) });
  }
  return [...groups.entries()].map(([label, tracks]) => ({ label, tracks }));
}

/** Returns { label, sides } or null if the id is missing/invalid or the lookup fails. */
export async function getRelease(mbid) {
  if (!mbid || !MBID_RE.test(String(mbid))) return null;
  try {
    const res = await fetch(`${MB_BASE}/release/${mbid}?inc=recordings+labels&fmt=json`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const labels = [...new Set((data["label-info"] || []).map((l) => l?.label?.name).filter(Boolean))];
    return { label: labels.join(", ") || null, sides: groupTracks(data.media) };
  } catch {
    return null;
  }
}

// ── Search + form prefill (admin smart fill) ─────────────────────────────────────────
// MusicBrainz allows ~1 request/second per client. Space our calls out per server instance
// and cache responses, so typing in the search box can't trip the limit.
let lastCall = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function throttledFetch(url, init, retries = 1) {
  const wait = lastCall + 1100 - Date.now();
  lastCall = Math.max(Date.now(), lastCall + 1100);
  if (wait > 0) await sleep(wait);
  const res = await fetch(url, init);
  // 503 = rate limited / busy: back off once, then give up (the UI says "try again").
  if (res.status === 503 && retries > 0) {
    await sleep(1500);
    return throttledFetch(url, init, retries - 1);
  }
  return res;
}

export class MusicBrainzBusyError extends Error {}

function mbFormat(media = []) {
  const f = media.map((m) => m.format).filter(Boolean);
  const counts = {};
  for (const x of f) counts[x] = (counts[x] || 0) + 1;
  return Object.entries(counts)
    .map(([x, n]) => (n > 1 ? `${n}×${x}` : x))
    .join(" + ");
}

/** Map a MusicBrainz media format ("12\" Vinyl", "CD", "Cassette") to our format group. */
export function formatGroupFromMb(formatText = "") {
  const f = formatText.toLowerCase();
  if (f.includes("vinyl") || /\b(7|10|12)"/.test(f)) return "Vinyl";
  if (f.includes("cd")) return "CD";
  if (f.includes("cassette")) return "Cassette";
  return null;
}

const releaseGroupCover = (rgid, size = 250) =>
  rgid ? `https://coverartarchive.org/release-group/${rgid}/front-${size}` : null;

/** Free-text release search. Returns up to 10 normalised results. */
export async function searchReleases(query) {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const url = `${MB_BASE}/release/?query=${encodeURIComponent(q)}&dismax=true&fmt=json&limit=10`;
  const res = await throttledFetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    next: { revalidate: 86400 },
  });
  if (res.status === 503) throw new MusicBrainzBusyError("MusicBrainz is busy");
  if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
  const data = await res.json();
  return (data.releases || []).map((r) => {
    const format = mbFormat(r.media);
    return {
      source: "musicbrainz",
      musicbrainz_release_id: r.id,
      album: r.title,
      artist: (r["artist-credit"] || []).map((a) => a.name + (a.joinphrase || "")).join("").trim(),
      year: r.date ? Number(String(r.date).slice(0, 4)) || null : null,
      country: r.country || null,
      label: (r["label-info"] || []).map((l) => l?.label?.name).filter(Boolean)[0] || null,
      format,
      format_group: formatGroupFromMb(format),
      thumb_url: releaseGroupCover(r["release-group"]?.id),
      release_group_id: r["release-group"]?.id || null,
    };
  });
}

/** First front image for a release (or its release group) from Cover Art Archive, or null. */
export async function coverArtFor(mbid, rgid) {
  for (const path of [`release/${mbid}`, rgid ? `release-group/${rgid}` : null].filter(Boolean)) {
    try {
      const res = await fetch(`https://coverartarchive.org/${path}`, {
        headers: { Accept: "application/json" },
        next: { revalidate: 86400 },
      });
      if (!res.ok) continue;
      const data = await res.json();
      const img = (data.images || []).find((i) => i.front) || data.images?.[0];
      const url = img?.thumbnails?.["500"] || img?.thumbnails?.large || img?.image;
      if (url) return url.replace(/^http:/, "https:");
    } catch {
      // try the next source
    }
  }
  return null;
}

/** Details for prefilling the add form after a result is picked. */
export async function getReleaseForForm(mbid) {
  if (!mbid || !MBID_RE.test(String(mbid))) return null;
  const res = await throttledFetch(`${MB_BASE}/release/${mbid}?inc=artist-credits+labels+release-groups+media&fmt=json`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    next: { revalidate: 86400 },
  });
  if (res.status === 503) throw new MusicBrainzBusyError("MusicBrainz is busy");
  if (!res.ok) return null;
  const r = await res.json();
  const format = mbFormat(r.media);
  return {
    source: "musicbrainz",
    musicbrainz_release_id: r.id,
    album: r.title,
    artist: (r["artist-credit"] || []).map((a) => a.name + (a.joinphrase || "")).join("").trim(),
    year: r.date ? Number(String(r.date).slice(0, 4)) || null : null,
    label: [...new Set((r["label-info"] || []).map((l) => l?.label?.name).filter(Boolean))].join(", ") || null,
    format,
    format_group: formatGroupFromMb(format),
    cover_url: await coverArtFor(r.id, r["release-group"]?.id),
    release_group_id: r["release-group"]?.id || null,
  };
}
