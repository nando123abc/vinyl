"use client";
import { useState } from "react";

const ERROR_COPY = {
  401: "Your session has expired. Sign in again to use lookups.",
  403: "This account isn't allowed to use lookups.",
  503: "Lookups aren't configured on this server. Enter the details by hand.",
};

/**
 * Search TMDB (kind="video") or IGDB (kind="game") through /api/lookup/* and hand the chosen
 * result to onPick. Never blocks saving: on any failure the form below stays usable.
 */
export default function LookupSearch({ kind, getToken, onPick }) {
  const [q, setQ] = useState("");
  const [videoType, setVideoType] = useState("multi");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [picking, setPicking] = useState(null);
  const [error, setError] = useState("");

  const source = kind === "video" ? "TMDB" : "IGDB";

  async function call(params) {
    const token = await getToken();
    const res = await fetch(`/api/lookup/${kind}?${new URLSearchParams(params)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(ERROR_COPY[res.status] || body.message || `${source} lookup failed.`);
    return body;
  }

  async function onSearch(e) {
    e.preventDefault();
    const query = q.trim();
    if (!query) return;
    setLoading(true);
    setError("");
    try {
      const params = { q: query };
      if (kind === "video" && videoType !== "multi") params.type = videoType;
      const { results: rows } = await call(params);
      setResults(rows || []);
    } catch (err) {
      setResults(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function pick(r) {
    if (kind !== "video") {
      onPick(r);
      return;
    }
    // Search results don't include the director/creator or seasons: fetch details.
    const key = `${r.tmdb_type}-${r.tmdb_id}`;
    setPicking(key);
    setError("");
    try {
      const { result } = await call({ id: String(r.tmdb_id), type: r.tmdb_type });
      onPick({ ...r, ...result });
    } catch (err) {
      setError(`${err.message} Basic details were filled in instead.`);
      onPick(r);
    } finally {
      setPicking(null);
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={onSearch} className="flex flex-wrap gap-2" role="search">
        <label className="sr-only" htmlFor={`lookup-${kind}`}>
          Search {source}
        </label>
        <input
          id={`lookup-${kind}`}
          type="search"
          className="min-w-0 flex-1 border rounded-xl px-3 py-2"
          placeholder={kind === "video" ? "Search films and TV on TMDB…" : "Search games on IGDB…"}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {kind === "video" ? (
          <>
            <label className="sr-only" htmlFor="lookup-video-type">
              Type
            </label>
            <select
              id="lookup-video-type"
              className="border rounded-xl px-3 py-2 bg-white text-neutral-900"
              value={videoType}
              onChange={(e) => setVideoType(e.target.value)}
            >
              <option value="multi">Films &amp; TV</option>
              <option value="movie">Films</option>
              <option value="tv">TV</option>
            </select>
          </>
        ) : null}
        <button type="submit" className="px-3 py-2 border rounded-xl" disabled={loading}>
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {error ? (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {error}
        </p>
      ) : null}

      {results ? (
        results.length === 0 ? (
          <p className="text-sm text-spotify-secondary-gray">No {source} results. Try another spelling, or fill in the form by hand.</p>
        ) : (
          <ul className="grid max-h-[22rem] grid-cols-1 gap-2 overflow-auto sm:grid-cols-2" aria-label={`${source} results`}>
            {results.map((r) => {
              const key = kind === "video" ? `${r.tmdb_type}-${r.tmdb_id}` : String(r.igdb_id);
              return (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => pick(r)}
                    disabled={!!picking}
                    className="flex w-full items-center gap-3 rounded-xl border p-2 text-left hover:bg-neutral-50 hover:text-black"
                  >
                    <span className="h-[69px] w-[46px] shrink-0 overflow-hidden rounded bg-neutral-700">
                      {r.cover_url ? (
                        // Small thumbnails straight from the provider CDN.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.cover_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.title}</span>
                      <span className="block truncate text-sm text-spotify-secondary-gray">
                        {[
                          r.year,
                          kind === "video" ? (r.tmdb_type === "tv" ? "TV" : "Film") : r.creator,
                          kind === "game" ? (r.platforms || []).join(", ") : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {picking === key ? <span className="text-xs">Loading details…</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
      <p className="text-xs text-spotify-secondary-gray">
        Data from {source}. Search is optional: you can always fill in the form by hand.
      </p>
    </div>
  );
}
