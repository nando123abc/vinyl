// Pure catalogue logic: URL controls, filtering, sorting and stats.
// Safe to import on server or client.
import {
  CATEGORIES,
  FORMATS,
  PLATFORMS,
  PLAY_STATUSES,
  alphaKey,
  displayCreator,
  displayTitle,
  formatGroup,
  formatParts,
  hasFormat,
  isTabletop,
  titleKey,
  mediaTypeOf,
} from "@/lib/media";
import { isSpecial, isUnclassifiedSpecial } from "@/lib/copy";

// "artist-asc" is each tab's default A–Z: artist for Audio, title for everything else.
export const SORTS = ["artist-asc", "artist-desc", "title-asc", "title-desc", "creator-asc", "creator-desc", "year-asc", "year-desc", "recent"];
export const DEFAULT_SORT = "artist-asc";

/** Who made it, as each tab names it in the sort menu. */
const CREATOR_WORD = { video: "director", game: "developer", print: "author" };

/** Sort menu for a tab, in order: [value, label]. */
export function sortOptions(category) {
  const byName =
    category === "music"
      ? [
          ["artist-asc", "A–Z by artist"],
          ["artist-desc", "Z–A by artist"],
          ["title-asc", "A–Z by title"],
          ["title-desc", "Z–A by title"],
        ]
      : [
          ["artist-asc", "A–Z by title"],
          ["artist-desc", "Z–A by title"],
          ["creator-asc", `A–Z by ${CREATOR_WORD[category] || "creator"}`],
          ["creator-desc", `Z–A by ${CREATOR_WORD[category] || "creator"}`],
        ];
  return [...byName, ["year-asc", "Oldest first"], ["year-desc", "Newest first"], ["recent", "Recently added"]].map(
    ([value, label]) => ({ value, label })
  );
}

/**
 * Keep the sort meaningful when switching tabs: Audio's "by title" is the other tabs' default A–Z,
 * and their "by director/author" has no Audio equivalent beyond the default (artist).
 */
export function sortForCategory(sort, category) {
  if (sortOptions(category).some((o) => o.value === sort)) return sort;
  if (/^(title|creator)-/.test(sort)) return sort.endsWith("desc") ? "artist-desc" : "artist-asc";
  return DEFAULT_SORT;
}
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

/**
 * "Needs attention" filters (?todo=), shared by the dashboard and the catalogue.
 * Same rules as needsAttention in src/lib/stats.js.
 */
export const TODO_FILTERS = {
  "no-cover": { label: "Missing cover art", test: (r) => !r.cover_url },
  "no-grade": { label: "Records without grades", test: (r) => mediaTypeOf(r) === "music" && !r.media_grade },
  "no-location": { label: "No shelf location", test: (r) => !r.location },
  lent: { label: "Lent out", test: (r) => !!r.lent_to },
  "special-unclassified": { label: "Special, not classified", test: (r) => isUnclassifiedSpecial(r) },
  "no-price": { label: "No price recorded", test: (r) => !r.is_wishlist && r.price_paid == null && r.cost_cents == null },
};

/** Old links used `sort=artist` / `sort=year`; anything unknown falls back to A–Z. */
export function normalizeSort(raw) {
  if (raw === "artist") return "artist-asc";
  if (raw === "year") return "year-asc";
  return SORTS.includes(raw) ? raw : DEFAULT_SORT;
}

export function normalizeCategory(raw) {
  const v = String(raw || "").toLowerCase();
  // Shelf names and other spellings in links: ?c=audio, ?c=games, ?c=books …
  const alias = { audio: "music", listen: "music", watch: "video", games: "game", play: "game", books: "print", read: "print" };
  if (alias[v]) return alias[v];
  return CATEGORY_IDS.includes(v) ? v : "music";
}

const str = (v) => (typeof v === "string" ? v : "");

/** Parse URL search params (server `searchParams` object or URLSearchParams) into controls. */
export function readControls(sp) {
  const get = (k) => (typeof sp?.get === "function" ? sp.get(k) : sp?.[k]);
  const type = str(get("type"));
  const status = str(get("status"));
  const c = normalizeCategory(get("c"));
  return {
    c,
    q: str(get("q")),
    favs: get("favs") === "1",
    special: get("special") === "1",
    format: str(get("format")),
    genre: str(get("genre")),
    year: /^\d{4}s?$/.test(str(get("year"))) ? str(get("year")) : "",
    sort: sortForCategory(normalizeSort(str(get("sort"))), c),
    type: type === "movie" || type === "tv" ? type : "",
    platform: str(get("platform")),
    status: PLAY_STATUSES.some((s) => s.id === status) ? status : "",
    view: get("view") === "index" ? "index" : "grid",
    todo: TODO_FILTERS[str(get("todo"))] ? str(get("todo")) : "",
  };
}

/**
 * Inverse of readControls: only non-default values, so URLs stay short.
 * `defaultCategory` is the tab shown when there's no ?c= (the user's biggest collection).
 */
export function controlsToSearch(c, defaultCategory = "music") {
  const p = new URLSearchParams();
  if (c.c && c.c !== defaultCategory) p.set("c", c.c);
  if (c.q) p.set("q", c.q);
  if (c.sort && c.sort !== DEFAULT_SORT) p.set("sort", c.sort);
  if (c.format) p.set("format", c.format);
  if (c.genre) p.set("genre", c.genre);
  if (c.year) p.set("year", c.year);
  if (c.favs) p.set("favs", "1");
  if (c.special) p.set("special", "1");
  if (c.type) p.set("type", c.type);
  if (c.platform) p.set("platform", c.platform);
  if (c.status) p.set("status", c.status);
  if (c.view === "index") p.set("view", "index");
  if (c.todo) p.set("todo", c.todo);
  return p.toString();
}

const lower = (v) => String(v ?? "").trim().toLowerCase();

/**
 * A `format=` value matches either a format group ("Vinyl", "CD") or the exact stored
 * value ("LP", "7-inch single") so old links like `?format=LP` keep working.
 */
export function matchesFormat(r, format) {
  const f = lower(format);
  if (!f) return true;
  return hasFormat(r, f) || lower(formatGroup(r)) === f || lower(r.format) === f;
}

export const playStatusOf = (r) => r?.play_status || "unplayed";

export function itemsInCategory(items, category) {
  return items.filter((r) => mediaTypeOf(r) === category);
}

/** Apply every control except category (pass items already narrowed to one category). */
export function filterItems(items, c, catNumbers) {
  const q = lower(c.q);
  return items.filter((r) => {
    if (q) {
      const hay = [
        r.artist,
        r.album,
        r.title,
        r.creator,
        r.year,
        r.notes,
        r.format,
        r.platform,
        r.genre,
        r.label,
        r.spine_number,
        r.isbn,
        r.issue,
        catNumbers?.get(r.id),
        catNumbers?.get(r.id)?.replace("–", "-"),
      ]
        .map(lower)
        .join(" ");
      if (!hay.includes(q)) return false;
    }
    if (c.favs && !r.is_favorite) return false;
    if (c.special && !isSpecial(r)) return false;
    if (c.format && !matchesFormat(r, c.format)) return false;
    if (c.genre && (r.genre || "") !== c.genre) return false;
    if (c.year && !matchesYear(r, c.year)) return false;
    if (c.type && r.sub_type !== c.type) return false;
    if (c.platform && (r.platform || "") !== c.platform) return false;
    if (c.status && playStatusOf(r) !== c.status) return false;
    if (c.todo && TODO_FILTERS[c.todo] && !TODO_FILTERS[c.todo].test(r)) return false;
    return true;
  });
}

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

function cmpAlpha(a, b) {
  const byName = collator.compare(alphaKey(a), alphaKey(b));
  if (byName !== 0) return byName;
  // Music: then by album. Video/games: alphaKey is already the title, so this is a no-op tie-break.
  return collator.compare(displayTitle(a), displayTitle(b));
}

/** Music by album title, then artist. */
function cmpTitle(a, b) {
  return collator.compare(titleKey(a), titleKey(b)) || collator.compare(alphaKey(a), alphaKey(b));
}

/** Director / developer / author, then title. Items without one go last either way. */
const creatorKey = (r) => displayCreator(r).replace(/^the\s+/i, "").trim();
function cmpCreator(a, b, reversed = false) {
  const ka = creatorKey(a);
  const kb = creatorKey(b);
  if (!ka !== !kb) return (!ka ? 1 : -1) * (reversed ? -1 : 1);
  return collator.compare(ka, kb) || collator.compare(titleKey(a), titleKey(b));
}

const ts = (r) =>
  Math.max(r.created_at ? new Date(r.created_at).getTime() : 0, r.updated_at ? new Date(r.updated_at).getTime() : 0);

export function sortItems(items, sort) {
  const arr = [...items];
  const yearAsc = (v) => (v != null && v !== "" && Number.isFinite(+v) ? +v : Infinity);
  const yearDesc = (v) => (v != null && v !== "" && Number.isFinite(+v) ? +v : -Infinity);
  switch (sort) {
    case "artist-desc":
      return arr.sort((a, b) => -cmpAlpha(a, b));
    case "title-asc":
      return arr.sort(cmpTitle);
    case "title-desc":
      return arr.sort((a, b) => -cmpTitle(a, b));
    case "creator-asc":
      return arr.sort(cmpCreator);
    case "creator-desc":
      return arr.sort((a, b) => cmpCreator(b, a, true));
    case "year-asc":
      return arr.sort((a, b) => yearAsc(a.year) - yearAsc(b.year));
    case "year-desc":
      return arr.sort((a, b) => yearDesc(b.year) - yearDesc(a.year));
    case "recent":
      return arr.sort((a, b) => ts(b) - ts(a));
    default:
      return arr.sort(cmpAlpha);
  }
}

const qty = (r) => Number(r.quantity) || 0;
const sumQty = (rows) => rows.reduce((s, r) => s + qty(r), 0);

/** The three stat blocks beside the category tabs. `owned` excludes wishlist items. */
export function categoryStats(category, owned, wishlist) {
  if (category === "music") {
    return [
      // Copies, not rows: matches the old "Total vinyls" figure.
      { label: "Records", value: sumQty(owned.filter((r) => formatGroup(r) === "Vinyl")) },
      { label: "Compact discs", value: sumQty(owned.filter((r) => formatGroup(r) === "CD")) },
      { label: "Favourites", value: owned.filter((r) => r.is_favorite).length },
    ];
  }
  if (category === "video") {
    return [
      { label: "Films", value: owned.filter((r) => r.sub_type !== "tv").length },
      { label: "TV series", value: owned.filter((r) => r.sub_type === "tv").length },
      { label: "4K UHD", value: owned.filter((r) => hasFormat(r, "4K UHD")).length },
    ];
  }
  if (category === "print") {
    const comics = (r) => ["Comic", "Graphic novel", "Manga"].includes(r.format);
    return [
      { label: "Books", value: owned.filter((r) => !comics(r) && r.format !== "Magazine").length },
      { label: "Comics & manga", value: owned.filter(comics).length },
      { label: "Magazines", value: owned.filter((r) => r.format === "Magazine").length },
    ];
  }
  // Play: video games and tabletop side by side (wishlist count is below the grid).
  void wishlist;
  const tabletop = owned.filter(isTabletop).length;
  return [
    { label: "Video games", value: owned.length - tabletop },
    { label: "Tabletop", value: tabletop },
    { label: "Finished", value: owned.filter((r) => !isTabletop(r) && playStatusOf(r) === "finished").length },
  ];
}

/** Format filters with counts. Known formats always show; extra stored values appear if present. */
export function formatOptions(category, owned) {
  const counts = new Map();
  for (const r of owned) {
    // A combo pack counts under each disc it includes (a digital code isn't a shelf format).
    const parts = category === "music" ? [formatGroup(r)] : formatParts(r.format).filter((p) => p !== "Digital");
    for (const g of parts) if (g) counts.set(g, (counts.get(g) || 0) + 1);
  }
  const known = FORMATS[category] || [];
  // Music: Vinyl and CD always show; Cassette only once there is one.
  // Video: VHS only once there is one. Read: only formats you actually have.
  const always = category === "music" ? ["Vinyl", "CD"] : category === "video" ? ["4K UHD", "Blu-ray", "DVD"] : category === "print" ? [] : known;
  const ordered = [
    ...known.filter((f) => always.includes(f) || counts.has(f)),
    ...[...counts.keys()].filter((f) => !known.includes(f)).sort(collator.compare),
  ];
  return ordered.map((f) => ({ value: f, count: counts.get(f) || 0 }));
}

export function platformOptions(owned) {
  const counts = new Map();
  for (const r of owned) if (r.platform) counts.set(r.platform, (counts.get(r.platform) || 0) + 1);
  const ordered = [
    ...PLATFORMS.filter((p) => counts.has(p)),
    ...[...counts.keys()].filter((p) => !PLATFORMS.includes(p)).sort(collator.compare),
  ];
  return ordered.map((p) => ({ value: p, count: counts.get(p) }));
}

/** Release year as a number, or null ("1994", "1994-05-01" → 1994). */
const releaseYear = (r) => {
  const y = parseInt(String(r?.year ?? ""), 10);
  return y >= 1000 && y <= 9999 ? y : null;
};

/** `year=` is an exact year ("1994") or a decade ("1990s"). */
export function matchesYear(r, year) {
  const y = releaseYear(r);
  if (y == null) return false;
  if (year.endsWith("s")) {
    const d = parseInt(year, 10);
    return y >= d && y <= d + 9;
  }
  return y === parseInt(year, 10);
}

/** Year filter options, newest first: decades, then each year that has items. */
export function yearOptions(owned) {
  const years = new Map();
  const decades = new Map();
  for (const r of owned) {
    const y = releaseYear(r);
    if (y == null) continue;
    years.set(y, (years.get(y) || 0) + 1);
    const d = `${Math.floor(y / 10) * 10}s`;
    decades.set(d, (decades.get(d) || 0) + 1);
  }
  const desc = (a, b) => parseInt(b, 10) - parseInt(a, 10);
  return {
    decades: [...decades.keys()].sort(desc).map((d) => ({ value: d, count: decades.get(d) })),
    years: [...years.keys()].sort((a, b) => b - a).map((y) => ({ value: String(y), count: years.get(y) })),
  };
}

export function genreOptions(owned) {
  return [...new Set(owned.map((r) => (r.genre || "").trim()).filter(Boolean))].sort(collator.compare);
}
