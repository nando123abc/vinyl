// Spending analytics. Pure: call with the owner's rows (same scoping rules as stats.js).
import { CATEGORIES, displayTitle, mediaTypeOf } from "@/lib/media";
import { addedAt, scope } from "@/lib/stats";
import { isSpecial } from "@/lib/copy";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const qty = (r) => Math.max(1, Number(r.quantity) || 1);

/** Unit price paid: price_paid, else the classic admin's cost_cents. null = not recorded. */
export function unitPrice(r) {
  if (r.price_paid != null && r.price_paid !== "") {
    const n = Number(r.price_paid);
    return Number.isFinite(n) ? n : null;
  }
  if (r.cost_cents != null && r.cost_cents !== "") {
    const n = Number(r.cost_cents) / 100;
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Total paid for the entry (unit price × copies), or null. */
export const totalPaid = (r) => (unitPrice(r) == null ? null : unitPrice(r) * qty(r));

const round2 = (n) => Math.round(n * 100) / 100;

function sumBy(rows, keyFn) {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    const v = totalPaid(r);
    if (!k || v == null) continue;
    m.set(k, (m.get(k) || 0) + v);
  }
  return [...m.entries()].map(([label, amount]) => ({ label, amount: round2(amount) })).sort((a, b) => b.amount - a.amount);
}

/** Everything the dashboard's Spending section needs. */
export function spendingStats(allRows, { category = "all", period = "all", now = new Date() } = {}) {
  const rows = scope(allRows, { category, period, now });
  const priced = rows.filter((r) => unitPrice(r) != null);
  const total = priced.reduce((s, r) => s + totalPaid(r), 0);
  const copies = priced.reduce((s, r) => s + qty(r), 0);

  // Trailing 12 months by acquired date (falls back to created_at), like "Added per month".
  const owned = scope(allRows, { category, period: "all", now });
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTHS[d.getMonth()], year: d.getFullYear(), amount: 0, current: i === 0 });
  }
  const idx = new Map(months.map((m, i) => [m.key, i]));
  for (const r of owned) {
    const v = totalPaid(r);
    if (v == null) continue;
    const d = addedAt(r);
    const i = idx.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (i !== undefined) months[i].amount += v;
  }
  months.forEach((m) => (m.amount = round2(m.amount)));

  const thisYear = new Date(now.getFullYear(), 0, 1);
  const spentThisYear = owned.filter((r) => addedAt(r) >= thisYear).reduce((s, r) => s + (totalPaid(r) ?? 0), 0);

  const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
  return {
    total: round2(total),
    average: copies ? round2(total / copies) : null,
    spentThisYear: round2(spentThisYear),
    pricedCount: priced.length,
    unpricedCount: rows.length - priced.length,
    perMonth: months,
    byCategory: sumBy(rows, (r) => CAT[mediaTypeOf(r)]),
    byFormat: sumBy(rows, (r) => (mediaTypeOf(r) === "game" ? r.platform : r.format)).slice(0, 6),
    byStore: sumBy(rows, (r) => (r.purchased_from || "").trim()).slice(0, 5),
    special: round2(priced.filter(isSpecial).reduce((s, r) => s + totalPaid(r), 0)),
    mostExpensive: [...priced]
      .sort((a, b) => unitPrice(b) - unitPrice(a))
      .slice(0, 5)
      .map((r) => ({ id: r.id, title: displayTitle(r), type: mediaTypeOf(r), amount: round2(unitPrice(r)) })),
  };
}

/** "$1,234" / "$24.99" style money for display (no currency conversion). */
export function money(n, { cents = true } = {}) {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return Number(n).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
}
