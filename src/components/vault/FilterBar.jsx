"use client";
import { useMemo } from "react";
import { PLAY_STATUSES, VIDEO_TYPES } from "@/lib/media";
import { TODO_FILTERS, formatOptions, genreOptions, matchesFormat, platformOptions, yearOptions } from "@/lib/catalog";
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
    "title-asc": "A–Z by title",
    "title-desc": "Z–A by title",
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

export default function FilterBar({ category, controls, items, onChange, searchOpen = false }) {
  // Counts for the type toggle use the whole category; format counts follow the type.
  const typed = useMemo(
    () => (category === "video" && controls.type ? items.filter((r) => r.sub_type === controls.type) : items),
    [category, controls.type, items]
  );
  const formats = useMemo(() => formatOptions(category, typed), [category, typed]);
  const platforms = useMemo(() => (category === "game" ? platformOptions(items) : []), [category, items]);
  const genres = useMemo(() => (category === "music" ? genreOptions(items) : []), [category, items]);
  const years = useMemo(() => yearOptions(items), [items]);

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

  // Sort (and the grid/index switch) as mono text at the end of the phone filter row.
  const sortSelect = (
    <MonoSelect
      label="Sort"
      hideLabel
      value={controls.sort}
      onChange={(sort) => onChange({ sort })}
      options={Object.entries(sortLabels).map(([value, label]) => ({ value, label }))}
    />
  );
  const viewToggle = (
    <div role="group" aria-label="View" className="flex shrink-0 items-center font-catalog text-xs text-muted">
      <ViewButton pressed={controls.view === "grid"} onClick={() => onChange({ view: "grid" })}>
        Grid
      </ViewButton>
      <span aria-hidden="true">/</span>
      <ViewButton pressed={controls.view === "index"} onClick={() => onChange({ view: "index" })}>
        Index
      </ViewButton>
    </div>
  );
  const showSearchOnPhone = searchOpen || !!controls.q;

  return (
    <>
    {/* Phones: Video's All / Movies / TV is a full-width 3-part control above the filters. */}
    {category === "video" ? (
      <TypeToggle controls={controls} onChange={onChange} className="mb-3 grid grid-cols-3 md:hidden" />
    ) : null}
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
        <div className="-mx-4 flex min-w-0 items-center gap-[18px] overflow-x-auto px-4 whitespace-nowrap md:gap-5 lg:mx-0 lg:overflow-visible lg:px-0">
          {category === "video" ? (
            <>
              <TypeToggle controls={controls} onChange={onChange} className="hidden shrink-0 md:flex" />
              <Divider className="hidden md:block" />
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
          {years.years.length > 0 || controls.year ? (
            <>
              <Divider />
              <MonoSelect
                label="Year"
                value={controls.year}
                onChange={(year) => onChange({ year })}
                options={[
                  { value: "", label: "Any" },
                  ...years.decades.map((d) => ({ value: d.value, label: d.value, note: d.count })),
                  ...years.years.map((y) => ({ value: y.value, label: y.value, note: y.count })),
                  ...(controls.year && ![...years.decades, ...years.years].some((o) => o.value === controls.year)
                    ? [{ value: controls.year, label: controls.year }]
                    : []),
                ]}
              />
            </>
          ) : null}
          <span className="ml-auto flex shrink-0 items-center gap-x-4 pl-2 md:hidden">
            {sortSelect}
            {viewToggle}
          </span>
        </div>

        {/* Search + sort + view. On phones search opens from the top-bar icon, as a full-width
            row above the filters; sort and view sit at the end of the filter row instead. */}
        <div
          className={`items-center gap-x-5 gap-y-1 max-md:order-first md:flex md:flex-wrap lg:ml-auto lg:flex-nowrap ${
            showSearchOnPhone ? "flex" : "hidden"
          }`}
        >
          <label className="flex h-11 min-w-0 flex-1 basis-full items-center gap-2 border-b border-ink sm:basis-auto lg:h-9 lg:w-[240px] lg:flex-none">
            <span className="sr-only">Search</span>
            <input
              id="catalog-search"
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
          <span className="hidden items-center gap-x-5 md:flex">
            {sortSelect}
            {viewToggle}
          </span>
        </div>
      </div>
    </div>
    </>
  );
}

/** Video: All / Movies / TV. */
function TypeToggle({ controls, onChange, className = "" }) {
  return (
    <div role="group" aria-label="Type" className={`border border-ink ${className}`}>
      {[{ id: "", label: "All" }, ...VIDEO_TYPES].map((t, i) => {
        const on = controls.type === t.id;
        return (
          <button
            key={t.id || "all"}
            type="button"
            aria-pressed={on}
            onClick={() => onChange({ type: t.id, format: "" })}
            className={`h-11 px-3.5 text-sm font-semibold md:h-[34px] ${i > 0 ? "max-md:border-l max-md:border-ink" : ""} ${
              on ? "bg-ink text-paper" : "text-ink hover:bg-ink/5"
            }`}
          >
            {t.label}
          </button>
        );
      })}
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

function Divider({ className = "" }) {
  return <span aria-hidden="true" className={`h-6 w-px shrink-0 bg-rule ${className}`} />;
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

/**
 * Native select styled as mono text, e.g. "Status: Any ▾". The real <select> sits invisibly on
 * top at 16px, so iOS doesn't zoom when it opens; the small mono text underneath is what shows.
 */
function MonoSelect({ label, hideLabel, value, onChange, options }) {
  const current = options.find((o) => o.value === value)?.label ?? options[0]?.label ?? "";
  return (
    <label className="relative inline-flex min-h-11 shrink-0 items-center gap-1 font-catalog text-xs text-muted hover:text-ink">
      <span className={hideLabel ? "sr-only" : undefined}>{label}:</span>
      <span aria-hidden="true" className="max-w-[12rem] truncate text-ink">
        {current}
      </span>
      <span aria-hidden="true" className="pointer-events-none">
        ▾
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-base opacity-0"
      >
        {options.map((o) => (
          <option key={o.value || "any"} value={o.value}>
            {o.note != null ? `${o.label} (${o.note})` : o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
