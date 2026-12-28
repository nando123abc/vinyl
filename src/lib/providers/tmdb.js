// src/lib/providers/tmdb.js
// SERVER-ONLY. Import only from route handlers / server actions, never from a "use client" file.
import "server-only";
// Env: TMDB_READ_TOKEN = TMDB "API Read Access Token" (v4 bearer token). No NEXT_PUBLIC_ prefix.
//
// Attribution (required for the free non-commercial key): show the TMDB logo and
// "This product uses the TMDB API but is not endorsed or certified by TMDB." in an About/Credits area.

const BASE = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p";

function token() {
  const t = process.env.TMDB_READ_TOKEN;
  if (!t) throw new Error("TMDB_READ_TOKEN is not set");
  return t;
}

async function tmdb(path, params = {}) {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token()}`, Accept: "application/json" },
    next: { revalidate: 60 * 60 * 24 }, // metadata changes rarely
  });
  if (!res.ok) throw new Error(`TMDB ${res.status} for ${path}`);
  return res.json();
}

export const posterUrl = (path, size = "w500") => (path ? `${IMG}/${size}${path}` : null);

/**
 * Search films and TV together.
 * Returns [{ source, tmdb_id, tmdb_type, sub_type, title, year, cover_url, overview }]
 */
export async function searchVideo(query, { type = "multi" } = {}) {
  const q = String(query || "").trim();
  if (!q) return [];
  const path = type === "movie" ? "/search/movie" : type === "tv" ? "/search/tv" : "/search/multi";
  const data = await tmdb(path, { query: q, include_adult: "false", language: "en-US", page: 1 });
  return (data.results || [])
    .filter((r) => (type === "multi" ? r.media_type === "movie" || r.media_type === "tv" : true))
    .slice(0, 12)
    .map((r) => {
      const kind = type === "multi" ? r.media_type : type;
      const date = kind === "tv" ? r.first_air_date : r.release_date;
      return {
        source: "tmdb",
        tmdb_id: r.id,
        tmdb_type: kind,
        sub_type: kind === "tv" ? "tv" : "movie",
        title: kind === "tv" ? r.name : r.title,
        year: date ? Number(date.slice(0, 4)) : null,
        cover_url: posterUrl(r.poster_path),
        overview: r.overview || "",
      };
    });
}

/**
 * Full details for prefilling the add form, including creator
 * (director for films, "created by" for TV) and runtime/seasons.
 */
export async function getVideo(tmdbId, tmdbType) {
  const kind = tmdbType === "tv" ? "tv" : "movie";
  const d = await tmdb(`/${kind}/${tmdbId}`, { append_to_response: "credits", language: "en-US" });
  const creator =
    kind === "tv"
      ? (d.created_by || []).map((p) => p.name).join(", ")
      : (d.credits?.crew || []).filter((p) => p.job === "Director").map((p) => p.name).join(", ");
  const date = kind === "tv" ? d.first_air_date : d.release_date;
  return {
    source: "tmdb",
    tmdb_id: d.id,
    tmdb_type: kind,
    sub_type: kind === "tv" ? "tv" : "movie",
    title: kind === "tv" ? d.name : d.title,
    creator: creator || null,
    year: date ? Number(date.slice(0, 4)) : null,
    cover_url: posterUrl(d.poster_path),
    genres: (d.genres || []).map((g) => g.name),
    runtime_minutes: kind === "movie" ? d.runtime ?? null : null,
    seasons: kind === "tv" && d.number_of_seasons ? `1–${d.number_of_seasons}` : null,
    tmdb_url: `https://www.themoviedb.org/${kind}/${d.id}`,
  };
}
