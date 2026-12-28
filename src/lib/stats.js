// src/lib/stats.js
// Pure functions that turn the owner's rows into dashboard numbers.
// No I/O: call from the dashboard server component after fetching rows with the user's session.
// The collection is small (hundreds to low thousands), so aggregating in JS is fine.

import { mediaTypeOf, displayCreator, displayTitle } from "@/lib/media";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The date an item joined the collection: acquired_on if present, else created_at. */
export const addedAt = (r) => new Date(r.acquired_on || r.created_at);

const qty = (r) => Math.max(1, Number(r.quantity) || 1);

/** Rolling dashboard periods. A specific year is "y2024"; "year" means this year. */
export const PERIODS = ["all", "year", "1m", "3m", "6m", "12m"];

/** Valid period id? (one of PERIODS, or "y" + a four-digit year) */
export const isPeriod = (p) => PERIODS.includes(p) || /^y(19|20)\d\d$/.test(String(p || ""));

/** The calendar year a period is, or null if it isn't a single year. */
export function periodYear(period, now = new Date()) {
  if (period === "year") return now.getFullYear();
  const m = /^y(\d{4})$/.exec(String(period || ""));
  return m ? Number(m[1]) : null;
}

/** { start, end } a period covers (end exclusive); nulls mean open-ended. */
export function periodRange(period, now = new Date()) {
  const y = periodYear(period, now);
  if (y != null) return { start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1) };
  // 12 months: this month plus the 11 before it (lines up with the month charts).
  if (period === "12m") return { start: new Date(now.getFullYear(), now.getMonth() - 11, 1), end: null };
  // 1 / 3 / 6 months: rolling, from the start of the same day N months ago.
  const n = { "1m": 1, "3m": 3, "6m": 6 }[period];
  return { start: n ? new Date(now.getFullYear(), now.getMonth() - n, now.getDate()) : null, end: null };
}

/** Years that have items in them, newest first (always includes this year). */
export function yearsWithItems(rows, now = new Date()) {
  const years = new Set([now.getFullYear()]);
  for (const r of rows) {
    if (r.is_wishlist) continue;
    const y = addedAt(r).getFullYear();
    if (Number.isFinite(y)) years.add(y);
  }
  return [...years].sort((a, b) => b - a);
}

/**
 * Filter rows by category ("all" | "music" | "video" | "game" | "print") and period
 * (see isPeriod). Wishlist items are always excluded.
 */
export function scope(rows, { category = "all", period = "all", now = new Date() } = {}) {
  const { start, end } = periodRange(period, now);
  return rows.filter(
    (r) =>
      !r.is_wishlist &&
      (category === "all" || mediaTypeOf(r) === category) &&
      (!start || addedAt(r) >= start) &&
      (!end || addedAt(r) < end)
  );
}

function countBy(rows, keyFn, weight = qty) {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (k == null || k === "") continue;
    m.set(k, (m.get(k) || 0) + weight(r));
  }
  return [...m.entries()].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n || String(a.label).localeCompare(String(b.label)));
}

/** Twelve buckets ending with the current month: [{ key, label, year, n, current }] */
export function addedPerMonth(rows, now = new Date()) {
  const buckets = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTHS[d.getMonth()], year: d.getFullYear(), n: 0, current: i === 0 });
  }
  const idx = new Map(buckets.map((b, i) => [b.key, i]));
  for (const r of rows) {
    const d = addedAt(r);
    const i = idx.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (i !== undefined) buckets[i].n += qty(r);
  }
  return buckets;
}

/** Release decades in chronological order, including empty decades between the first and last. */
export function byDecade(rows) {
  const years = rows.map((r) => Number(r.year)).filter((y) => y > 1800 && y < 2200);
  if (!years.length) return [];
  const lo = Math.floor(Math.min(...years) / 10) * 10;
  const hi = Math.floor(Math.max(...years) / 10) * 10;
  const out = [];
  for (let d = lo; d <= hi; d += 10) out.push({ decade: d, label: `${String(d).slice(2)}s`, n: 0 });
  for (const r of rows) {
    const y = Number(r.year);
    if (!(y > 1800 && y < 2200)) continue;
    out[(Math.floor(y / 10) * 10 - lo) / 10].n += qty(r);
  }
  return out;
}

/** Everything the dashboard renders, in one object. */
export function dashboardStats(allRows, { category = "all", period = "all", now = new Date() } = {}) {
  const rows = scope(allRows, { category, period, now });
  const owned = scope(allRows, { category, period: "all", now });
  const sum = (list) => list.reduce((s, r) => s + qty(r), 0);
  const thisYear = new Date(now.getFullYear(), 0, 1);
  const lastYearStart = new Date(now.getFullYear() - 1, 0, 1);
  const lastYearSameDay = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

  const addedThisYear = sum(owned.filter((r) => addedAt(r) >= thisYear));
  const addedLastYearToDate = sum(owned.filter((r) => addedAt(r) >= lastYearStart && addedAt(r) <= lastYearSameDay));

  const games = owned.filter((r) => mediaTypeOf(r) === "game");
  const statusCount = (s) => sum(games.filter((g) => (g.play_status || "unplayed") === s));
  const finished = statusCount("finished");

  return {
    kpis: {
      items: sum(rows),
      byCategory: {
        music: sum(rows.filter((r) => mediaTypeOf(r) === "music")),
        video: sum(rows.filter((r) => mediaTypeOf(r) === "video")),
        game: sum(rows.filter((r) => mediaTypeOf(r) === "game")),
        print: sum(rows.filter((r) => mediaTypeOf(r) === "print")),
      },
      addedThisYear,
      addedVsLastYear: addedThisYear - addedLastYearToDate,
      favourites: sum(rows.filter((r) => r.is_favorite)),
      wishlist: allRows.filter((r) => r.is_wishlist && (category === "all" || mediaTypeOf(r) === category)).length,
    },
    perMonth: addedPerMonth(owned, now), // always the trailing 12 months
    byFormat: countBy(rows, (r) => (mediaTypeOf(r) === "game" ? r.platform : r.format)),
    byDecade: byDecade(rows),
    topCreators: countBy(rows, (r) => displayCreator(r).split(",")[0].trim()).slice(0, 5),
    needsAttention: [
      { id: "no-cover", label: "Missing cover art", n: rows.filter((r) => !r.cover_url).length },
      { id: "no-grade", label: "Records without grades", n: rows.filter((r) => mediaTypeOf(r) === "music" && !r.media_grade).length },
      { id: "no-location", label: "No shelf location", n: rows.filter((r) => !r.location).length },
      { id: "lent", label: "Lent out", n: rows.filter((r) => r.lent_to).length },
    ],
    games: {
      unplayed: statusCount("unplayed"),
      playing: statusCount("playing"),
      finished,
      clearedPct: games.length ? Math.round((finished / sum(games)) * 100) : null,
    },
    recent: [...owned].sort((a, b) => addedAt(b) - addedAt(a)).slice(0, 5).map((r) => ({
      id: r.id, title: displayTitle(r), type: mediaTypeOf(r), format: mediaTypeOf(r) === "game" ? r.platform : r.format, added: addedAt(r),
    })),
  };
}
