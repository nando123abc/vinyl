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
