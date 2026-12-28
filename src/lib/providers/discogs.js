// src/lib/providers/discogs.js — SERVER-ONLY.
// Env (either one, no NEXT_PUBLIC_ prefix):
//   DISCOGS_TOKEN                                   personal access token, or
//   DISCOGS_CONSUMER_KEY + DISCOGS_CONSUMER_SECRET  app credentials (enough for database search)
// Both come from discogs.com → Settings → Developers. Authenticated limit: 60 requests/minute.
// Attribution: "Data provided by Discogs" with a link (shown in the site footer).
import "server-only";
import { suggestFromText } from "@/lib/copy";

const API = "https://api.discogs.com";
const USER_AGENT = "VaultCatalogue/1.0";

export const discogsConfigured = () =>
  !!(process.env.DISCOGS_TOKEN || (process.env.DISCOGS_CONSUMER_KEY && process.env.DISCOGS_CONSUMER_SECRET));

function authHeader() {
  if (process.env.DISCOGS_TOKEN) return `Discogs token=${process.env.DISCOGS_TOKEN}`;
  return `Discogs key=${process.env.DISCOGS_CONSUMER_KEY}, secret=${process.env.DISCOGS_CONSUMER_SECRET}`;
}
export const discogsReleaseUrl = (id) => `https://www.discogs.com/release/${id}`;

export class DiscogsBusyError extends Error {}

async function discogs(path, params = {}) {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Authorization: authHeader(),
      Accept: "application/vnd.discogs.v2.discogs+json",
    },
    next: { revalidate: 86400 },
  });
  if (res.status === 429) throw new DiscogsBusyError("Discogs rate limit");
  if (!res.ok) throw new Error(`Discogs ${res.status} for ${path}`);
  return res.json();
}

// Discogs disambiguates artists as "Name (2)"; drop that suffix.
const cleanArtist = (s) => String(s || "").replace(/\s\(\d+\)$/, "").trim();
const isPlaceholder = (url) => !url || /spacer\.gif$/i.test(url);

function formatGroup(formats = []) {
  const f = formats.map((x) => x.toLowerCase());
  if (f.includes("vinyl") || f.some((x) => /\b(lp|7"|10"|12")\b/.test(x))) return "Vinyl";
  if (f.includes("cd") || f.includes("cdr")) return "CD";
  if (f.includes("cassette")) return "Cassette";
  return null;
}

/** Free-text release search. Returns up to 10 normalised results. */
export async function searchDiscogs(query) {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const data = await discogs("/database/search", { q, type: "release", per_page: 10, page: 1 });
  return (data.results || []).map((r) => {
    const [artistPart, ...titleParts] = String(r.title || "").split(" - ");
    const formats = Array.isArray(r.format) ? r.format : [];
    const formatText = formats.join(", ");
    const hints = suggestFromText(formatText, "music");
    const label = Array.isArray(r.label) ? r.label[0] : null;
    return {
      source: "discogs",
      discogs_id: r.id,
      album: titleParts.length ? titleParts.join(" - ").trim() : r.title,
      artist: titleParts.length ? cleanArtist(artistPart) : "",
      year: r.year ? Number(r.year) || null : null,
      country: r.country || null,
      label,
      catno: r.catno && r.catno !== "none" ? r.catno : null,
      genre: (Array.isArray(r.style) && r.style[0]) || (Array.isArray(r.genre) && r.genre[0]) || null,
      format: formatText,
      format_group: formatGroup(formats),
      // From Discogs' format descriptions ("Limited Edition", "Numbered", "Red", "Unofficial Release"…)
      variants: hints.variants,
      release_type: /unofficial release/i.test(formatText) ? "unofficial" : /\bpromo\b/i.test(formatText) ? "promo" : null,
      thumb_url: isPlaceholder(r.thumb) ? null : r.thumb,
      cover_url: isPlaceholder(r.cover_image) ? null : r.cover_image,
    };
  });
}
