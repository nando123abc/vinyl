"use client";
import { useEffect, useRef, useState } from "react";

const SOURCE = { music: "MusicBrainz", video: "TMDB", game: "IGDB", print: "Open Library" };
const MUSIC_SOURCE_LABEL = { discogs: "Discogs", musicbrainz: "MusicBrainz" };
// MusicBrainz allows ~1 request/second, so music waits a little longer and needs 3 characters.
const DEBOUNCE = { music: 550, video: 300, game: 300, print: 400 };
const MIN_CHARS = { music: 3, video: 2, game: 2, print: 3 };
const THUMB_W = { music: 42, video: 28, game: 33, print: 28 };
// Shown under the results: what each source is weak at.
const SOURCE_HINT = {
  game: "Board, card and tabletop games aren't on IGDB. Enter them manually.",
  print: "Search by title, author or ISBN. Single comic issues and magazines are often missing, so enter those manually.",
};

const ERROR_COPY = {
  401: "Your session has expired. Sign in again to search.",
  403: "This account can't use lookups.",
};

/** Normalised row for display: { key, title, meta, thumb }. */
function describe(type, r) {
  if (type === "music" && r.source === "discogs") {
    return {
      key: `d-${r.discogs_id}`,
      title: r.album,
      meta: [r.artist, r.year, r.format, r.country].filter(Boolean).join(" · "),
      thumb: r.thumb_url,
    };
  }
  if (type === "music") {
    return {
      key: r.musicbrainz_release_id,
      title: r.album,
      meta: [r.artist, r.year, r.format, r.country].filter(Boolean).join(" · "),
      thumb: r.thumb_url,
    };
  }
  if (type === "video") {
    return {
      key: `${r.tmdb_type}-${r.tmdb_id}`,
      title: r.title,
      meta: [r.tmdb_type === "tv" ? "TV" : "Movie", r.year].filter(Boolean).join(" · "),
      thumb: r.cover_url,
    };
  }
  if (type === "print") {
    return {
      key: r.openlibrary_id || r.isbn,
      title: r.title,
      meta: [r.creator, r.year, r.format].filter(Boolean).join(" · "),
      thumb: r.thumb_url,
    };
  }
  return {
    key: String(r.igdb_id),
    title: r.title,
    meta: [r.creator, r.year, (r.platforms || []).slice(0, 3).join(", ")].filter(Boolean).join(" · "),
    thumb: r.cover_url,
  };
}

/**
 * Step 02 — search as you type against /api/lookup/{type}. Calls onPick(result) with the raw
 * normalised result; the parent fills the form. onManual() switches to manual entry.
 */
export default function SmartSearch({ type, pickedKey, onPick, onManual, initialQuery = "", sources = null }) {
  const [query, setQuery] = useState(initialQuery);
  const [state, setState] = useState({ status: "idle", results: [], error: "" });
  const [musicSource, setMusicSource] = useState(() => (sources && sources[0]) || "musicbrainz");
  const reqId = useRef(0);
  const listRef = useRef(null);
  const source = type === "music" ? MUSIC_SOURCE_LABEL[musicSource] : SOURCE[type];

  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_CHARS[type]) return undefined;
    const controller = new AbortController();
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, status: "loading", error: "" }));
      try {
        const src = type === "music" ? `&source=${musicSource}` : "";
        const res = await fetch(`/api/lookup/${type}?q=${encodeURIComponent(q)}${src}`, { signal: controller.signal });
        const body = await res.json().catch(() => ({}));
        if (id !== reqId.current) return; // a newer search is in flight
        if (!res.ok) {
          const message =
            ERROR_COPY[res.status] ||
            body.message ||
            `${source} search failed. Try again, or enter the details manually.`;
          setState({ status: "error", results: [], error: message });
          return;
        }
        setState({ status: "done", results: body.results || [], error: "" });
      } catch (err) {
        if (err.name !== "AbortError" && id === reqId.current) {
          setState({ status: "error", results: [], error: `Couldn't reach ${source}. Enter the details manually.` });
        }
      }
    }, DEBOUNCE[type]);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, type, source, musicSource]);

  const tooShort = query.trim().length < MIN_CHARS[type];
  const rows = tooShort ? [] : state.results.map((r) => ({ raw: r, ...describe(type, r) }));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-catalog text-xs text-muted">02 — Find it on {source}</span>
        {sources && sources.length > 1 ? (
          <span role="group" aria-label="Search source" className="flex gap-3 font-catalog text-[11px]">
            {sources.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={musicSource === s}
                onClick={() => setMusicSource(s)}
                className={`min-h-8 ${musicSource === s ? "text-ink underline underline-offset-4" : "text-muted hover:text-ink"}`}
              >
                {MUSIC_SOURCE_LABEL[s]}
              </button>
            ))}
          </span>
        ) : null}
      </div>
      <label className="flex h-11 items-center gap-2 border-b-2 border-ink">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        <span className="sr-only">Search {source}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks the top result; ↓ moves into the list.
            if (e.key === "Enter" && rows.length) {
              e.preventDefault();
              onPick(rows[0].raw);
            } else if (e.key === "ArrowDown" && rows.length) {
              e.preventDefault();
              listRef.current?.querySelector("button")?.focus();
            }
          }}
          placeholder={type === "music" ? "Album or artist…" : type === "video" ? "Film or series…" : type === "print" ? "Title, author or ISBN…" : "Game title…"}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-[17px] font-semibold text-ink outline-none"
          aria-describedby="smart-search-status"
        />
      </label>

      <p id="smart-search-status" className="font-catalog text-[11px] text-muted" aria-live="polite">
        {tooShort
          ? `Type ${MIN_CHARS[type]}+ characters to search.`
          : state.status === "loading"
            ? "Searching…"
            : state.status === "done"
              ? `${rows.length} result${rows.length === 1 ? "" : "s"}`
              : ""}
      </p>

      {state.status === "error" && !tooShort ? (
        <p role="alert" className="text-sm text-signal">
          {state.error}
        </p>
      ) : null}

      {rows.length > 0 ? (
        <ul
          ref={listRef}
          role="listbox"
          aria-label={`${source} results`}
          className="flex max-h-[420px] flex-col overflow-y-auto"
          onKeyDown={(e) => {
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            const buttons = [...e.currentTarget.querySelectorAll("button")];
            const i = buttons.indexOf(document.activeElement);
            const next = e.key === "ArrowDown" ? Math.min(i + 1, buttons.length - 1) : i - 1;
            if (next < 0) e.currentTarget.parentElement.querySelector("input")?.focus();
            else buttons[next]?.focus();
          }}
        >
          {rows.map((r) => {
            const on = r.key === pickedKey;
            return (
              <li key={r.key} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => onPick(r.raw)}
                  className={`flex w-full items-center gap-3 border-b border-l-[3px] border-b-rule py-2.5 pr-2.5 pl-2 text-left ${
                    on ? "border-l-ink bg-[#ebe6da]" : "border-l-transparent hover:bg-[#ebe6da]/60"
                  }`}
                >
                  <span className="relative h-[42px] shrink-0 overflow-hidden bg-[#3a3a32]" style={{ width: THUMB_W[type] }}>
                    {r.thumb ? (
                      // Small thumbnails straight from the provider CDN (some may not exist).
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={r.thumb}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : null}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-bold">{r.title}</span>
                    <span className="truncate font-catalog text-[11px] text-muted">{r.meta}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : state.status === "done" && !tooShort ? (
        <p className="text-sm text-muted">No matches on {source}.</p>
      ) : null}

      <button
        type="button"
        onClick={onManual}
        className="min-h-11 self-start text-left text-sm underline underline-offset-4 hover:text-signal"
      >
        Can&apos;t find it? Enter details manually
      </button>
      {SOURCE_HINT[type] ? <p className="font-catalog text-[11px] leading-relaxed text-muted">{SOURCE_HINT[type]}</p> : null}
    </div>
  );
}
