"use client";
import { useMemo } from "react";
import { PLAY_STATUSES, VIDEO_TYPES } from "@/lib/media";
import { TODO_FILTERS, formatOptions, genreOptions, matchesFormat, platformOptions } from "@/lib/catalog";
import { isSpecial } from "@/lib/copy";

const SEARCH_PLACEHOLDER = {
  music: "Search artist, album, catalogue no.",
  video: "Search title, director, series…",
  game: "Search title, studio, publisher",
  print: "Search title, author, ISBN",
};

const SORT_LABELS = {
  music: {
    "artist-asc": "A–Z by artist",
    "artist-desc": "Z–A by artist",
    "year-asc": "Oldest first",
    "year-desc": "Newest first",
    recent: "Recently added",
  },
  other: {
    "artist-asc": "A–Z by title",
    "artist-desc": "Z–A by title",
    "year-asc": "Oldest first",
    "year-desc": "Newest first",
    recent: "Recently added",
  },
};

export default function FilterBar({ category, controls, items, onChange }) {
  // Counts for the type toggle use the whole category; format counts follow the type.
  const typed = useMemo(
    () => (category === "video" && controls.type ? items.filter((r) => r.sub_type === controls.type) : items),
    [category, controls.type, items]
  );
  const formats = useMemo(() => formatOptions(category, typed), [category, typed]);
  const platforms = useMemo(() => (category === "game" ? platformOptions(items) : []), [category, items]);
  const genres = useMemo(() => (category === "music" ? genreOptions(items) : []), [category, items]);

  // A legacy exact value like `?format=LP` isn't one of the group filters: show it as its own chip.
  const legacyFormat =
    controls.format && !formats.some((f) => f.value.toLowerCase() === controls.format.toLowerCase())
      ? controls.format
      : "";
  const legacyCount = legacyFormat ? typed.filter((r) => matchesFormat(r, legacyFormat)).length : 0;

  const noneActive = !controls.format && !controls.favs && !controls.special;
  const toggleFormat = (value) =>
    onChange({ format: controls.format.toLowerCase() === value.toLowerCase() ? "" : value });

  const sortLabels = category === "music" ? SORT_LABELS.music : SORT_LABELS.other;

  const todo = TODO_FILTERS[controls.todo];
  const specialCount = items.filter(isSpecial).length;
  const specialChip =
    specialCount > 0 || controls.special ? (
      <Filter pressed={controls.special} count={specialCount} onClick={() => onChange({ special: !controls.special })}>
        Special
      </Filter>
    ) : null;

  return (
    <div className="border-t border-b border-t-ink border-b-rule">
      {todo ? (
        <div className="flex flex-wrap items-center gap-3 border-b border-rule py-2 font-catalog text-xs">
          <span className="text-muted">Needs attention:</span>
          <span className="text-signal">{todo.label}</span>
          <button
            type="button"
            onClick={() => onChange({ todo: "" })}
            className="min-h-11 underline underline-offset-4 hover:text-signal md:min-h-0"
            aria-label={`Remove filter: ${todo.label}`}
          >
            Remove ×
          </button>
        </div>
      ) : null}
      <div className="flex flex-col gap-x-5 gap-y-1 py-1.5 lg:flex-row lg:flex-wrap lg:items-center">
        {/* Filters: scroll sideways on small screens */}
        <div className="-mx-4 flex min-w-0 items-center gap-5 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0">
          {category === "video" ? (
            <>
              <div role="group" aria-label="Type" className="flex shrink-0 border border-ink">
                {[{ id: "", label: "All" }, ...VIDEO_TYPES].map((t) => {
                  const on = controls.type === t.id;
                  return (
                    <button
                      key={t.id || "all"}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onChange({ type: t.id, format: "" })}
                      className={`h-11 px-3.5 text-sm font-semibold md:h-[34px] ${
                        on ? "bg-ink text-paper" : "text-ink hover:bg-ink/5"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <Divider />
            </>
          ) : null}

          {category === "game" ? (
            <>
              <Filter pressed={!controls.platform && !controls.special} count={items.length} onClick={() => onChange({ platform: "", special: false })}>
                All
              </Filter>
              {platforms.map((p) => (
                <Filter
                  key={p.value}
                  pressed={controls.platform === p.value}
                  count={p.count}
                  onClick={() => onChange({ platform: controls.platform === p.value ? "" : p.value })}
                >
                  {p.value}
                </Filter>
              ))}
              {specialChip}
              <Divider />
              <MonoSelect
                label="Status"
                value={controls.status}
                onChange={(status) => onChange({ status })}
                options={[{ value: "", label: "Any" }, ...PLAY_STATUSES.map((s) => ({ value: s.id, label: s.label }))]}
              />
            </>
          ) : (
            <>
              <Filter
                pressed={noneActive}
                count={typed.length}
                onClick={() => onChange({ format: "", favs: false, special: false })}
              >
                {category === "video" ? "All formats" : "All"}
              </Filter>
              {formats.map((f) => (
                <Filter
                  key={f.value}
                  pressed={controls.format.toLowerCase() === f.value.toLowerCase()}
                  count={f.count}
                  onClick={() => toggleFormat(f.value)}
                >
                  {f.value}
                </Filter>
              ))}
              {legacyFormat ? (
                <Filter pressed count={legacyCount} onClick={() => onChange({ format: "" })}>
                  {legacyFormat}
                </Filter>
              ) : null}
              {category === "video" || category === "print" ? specialChip : null}
              {category === "music" ? (
                <>
                  <Filter
                    pressed={controls.favs}
                    count={items.filter((r) => r.is_favorite).length}
                    onClick={() => onChange({ favs: !controls.favs })}
                  >
                    Favourites
                  </Filter>
                  {specialChip}
                  {genres.length > 0 || controls.genre ? (
                    <>
                      <Divider />
                      <MonoSelect
                        label="Genre"
                        value={controls.genre}
                        onChange={(genre) => onChange({ genre })}
                        options={[
                          { value: "", label: "Any" },
                          ...genres.map((g) => ({ value: g, label: g })),
                          ...(controls.genre && !genres.includes(controls.genre)
                            ? [{ value: controls.genre, label: controls.genre }]
                            : []),
                        ]}
                      />
                    </>
                  ) : null}
                </>
              ) : null}
            </>
          )}
        </div>

        {/* Search + sort + view */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 lg:ml-auto lg:flex-nowrap">
          <label className="flex h-11 min-w-0 basis-full items-center gap-2 border-b border-ink sm:flex-1 sm:basis-auto lg:h-9 lg:w-[240px] lg:flex-none">
            <span className="sr-only">Search</span>
            <input
              type="search"
              inputMode="search"
              value={controls.q}
              onChange={(e) => onChange({ q: e.target.value })}
              placeholder={SEARCH_PLACEHOLDER[category]}
              className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none md:text-sm"
            />
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
          </label>
          <MonoSelect
            label="Sort"
            hideLabel
            value={controls.sort}
            onChange={(sort) => onChange({ sort })}
            options={Object.entries(sortLabels).map(([value, label]) => ({ value, label }))}
          />
          <div role="group" aria-label="View" className="flex items-center font-catalog text-xs text-muted">
            <ViewButton pressed={controls.view === "grid"} onClick={() => onChange({ view: "grid" })}>
              Grid
            </ViewButton>
            <span aria-hidden="true">/</span>
            <ViewButton pressed={controls.view === "index"} onClick={() => onChange({ view: "index" })}>
              Index
            </ViewButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function Filter({ pressed, count, onClick, children }) {
  return (
    <button type="button" aria-pressed={!!pressed} onClick={onClick} className="liner-filter shrink-0">
      {children}
      <sup className="ml-[3px] inline-block font-catalog text-[10px] font-normal">{count}</sup>
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="h-6 w-px shrink-0 bg-rule" />;
}

function ViewButton({ pressed, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`min-h-11 px-1 ${pressed ? "text-ink underline underline-offset-4" : "hover:text-ink"}`}
    >
      {children}
    </button>
  );
}

/** Native select styled as mono text, e.g. "Status: Any ▾". */
function MonoSelect({ label, hideLabel, value, onChange, options }) {
  return (
    <label className="inline-flex min-h-11 shrink-0 items-center gap-1 font-catalog text-xs text-muted hover:text-ink">
      <span className={hideLabel ? "sr-only" : undefined}>{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field-sizing-content max-w-[12rem] cursor-pointer appearance-none truncate bg-transparent text-ink outline-none"
      >
        {options.map((o) => (
          <option key={o.value || "any"} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="pointer-events-none">
        ▾
      </span>
    </label>
  );
}
