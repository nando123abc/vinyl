// Filtering / sorting for /admin/manage. Pure: used by the table (client) and by the
// "current view" CSV export (server), so both apply exactly the same rules.
import { CATEGORIES, displayCreator, displayTitle, formatParts, mediaTypeOf } from "@/lib/media";
import { TODO_FILTERS } from "@/lib/catalog";
import { isSpecial } from "@/lib/copy";
import { unitPrice } from "@/lib/spending";

export const VIEWS = [
  { id: "all", label: "All" },
  ...CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
  { id: "wishlist", label: "Wishlist" },
  { id: "special", label: "Special copies" },
  { id: "attention", label: "Needs attention", warn: true },
];

export const SORTS = [
  { id: "updated", label: "Recently updated" },
  { id: "added", label: "Recently added" },
  { id: "title", label: "Title A–Z" },
  { id: "number", label: "Catalogue no." },
  { id: "price", label: "Price (high → low)" },
];

export const NOT_SET = "__none__";
export const PAGE_SIZE = 25;
export const PAGE_SIZES = [25, 50, 100];

/** "Format" column/filter value: platform for games, stored format otherwise. */
export const formatOf = (r) => (mediaTypeOf(r) === "game" ? r.platform : r.format) || "";

/** Every format an item counts under: a video combo pack ("4K UHD + Blu-ray") has several. */
export const formatsOf = (r) => (mediaTypeOf(r) === "video" ? formatParts(r.format) : [formatOf(r)].filter(Boolean));

const needsAttention = (r) => Object.values(TODO_FILTERS).some((t) => t.test(r));

function inView(r, view, todo) {
  if (view === "wishlist") return !!r.is_wishlist;
  if (r.is_wishlist) return false;
  if (view === "attention") return todo && TODO_FILTERS[todo] ? TODO_FILTERS[todo].test(r) : needsAttention(r);
  if (view === "all") return true;
  if (view === "special") return isSpecial(r);
  return mediaTypeOf(r) === view;
}

export function viewCounts(rows) {
  return Object.fromEntries(VIEWS.map((v) => [v.id, rows.filter((r) => inView(r, v.id, "")).length]));
}

/** Parse URL params (URLSearchParams or plain object). */
export function readManageParams(sp) {
  const get = (k) => (typeof sp?.get === "function" ? sp.get(k) : sp?.[k]) || "";
  const view = VIEWS.some((v) => v.id === get("view")) ? get("view") : "all";
  return {
    view,
    todo: TODO_FILTERS[get("todo")] ? get("todo") : "",
    q: String(get("q")).slice(0, 120),
    format: get("format"),
    location: get("location"),
    label: get("label"),
    condition: get("condition"),
    sort: SORTS.some((s) => s.id === get("sort")) ? get("sort") : "updated",
    page: Math.max(1, Number.parseInt(get("page"), 10) || 1),
    per: PAGE_SIZES.includes(Number(get("per"))) ? Number(get("per")) : PAGE_SIZE,
  };
}

export function manageParamsToSearch(p) {
  const s = new URLSearchParams();
  if (p.view !== "all") s.set("view", p.view);
  if (p.todo) s.set("todo", p.todo);
  if (p.q) s.set("q", p.q);
  if (p.format) s.set("format", p.format);
  if (p.location) s.set("location", p.location);
  if (p.label) s.set("label", p.label);
  if (p.condition) s.set("condition", p.condition);
  if (p.sort !== "updated") s.set("sort", p.sort);
  if (p.page > 1) s.set("page", String(p.page));
  if (p.per && p.per !== PAGE_SIZE) s.set("per", String(p.per));
  return s.toString();
}

const ts = (v) => (v ? new Date(v).getTime() : 0);

/** Apply view + search + dropdowns + sort. `numbers` = catalogue numbers (id → "AU–0001"). */
export function filterManage(rows, p, numbers) {
  const q = p.q.trim().toLowerCase();
  const out = rows.filter((r) => {
    if (!inView(r, p.view, p.todo)) return false;
    if (q) {
      const hay = [displayTitle(r), displayCreator(r), r.label, r.spine_number, r.isbn, r.issue, numbers?.get(r.id), numbers?.get(r.id)?.replace("–", "-")]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (p.format && !formatsOf(r).includes(p.format)) return false;
    if (p.label && (p.label === NOT_SET ? !!r.label : r.label !== p.label)) return false;
    if (p.location && (p.location === NOT_SET ? !!r.location : r.location !== p.location)) return false;
    if (p.condition && (p.condition === NOT_SET ? !!r.condition : r.condition !== p.condition)) return false;
    return true;
  });
  const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
  switch (p.sort) {
    case "added":
      return out.sort((a, b) => ts(b.created_at) - ts(a.created_at));
    case "title":
      return out.sort((a, b) => collator.compare(displayTitle(a).replace(/^the\s+/i, ""), displayTitle(b).replace(/^the\s+/i, "")));
    case "price":
      return out.sort((a, b) => (unitPrice(b) ?? -1) - (unitPrice(a) ?? -1));
    case "number":
      return out.sort((a, b) => collator.compare(numbers?.get(a.id) || "~", numbers?.get(b.id) || "~"));
    default:
      return out.sort((a, b) => ts(b.updated_at || b.created_at) - ts(a.updated_at || a.created_at));
  }
}

/** Distinct values for a dropdown (within the current view), A–Z. The getter may return an array. */
export function distinctValues(rows, getter) {
  const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
  return [...new Set(rows.flatMap((r) => getter(r)).filter(Boolean))].sort(collator.compare);
}
