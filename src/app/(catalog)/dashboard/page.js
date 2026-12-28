import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import MonthChart from "@/components/vault/dashboard/MonthChart";
import HideMoneyToggle from "@/components/vault/dashboard/HideMoneyToggle";
import { requireUser } from "@/lib/auth";
import { requireSetup } from "@/lib/profile";
import { listRecords } from "@/lib/records";
import { dashboardStats, isPeriod, periodYear, scope, yearsWithItems } from "@/lib/stats";
import { money, spendingStats } from "@/lib/spending";
import { specialBreakdown } from "@/lib/copy";
import { TODO_FILTERS } from "@/lib/catalog";
import { CATEGORIES, mediaTypeOf, orderTypesByCount } from "@/lib/media";
import { normalizeCoverUrl } from "@/lib/covers";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard · Vault" };

// Every column the stats read.
const COLUMNS = [
  "id",
  "media_type",
  "is_wishlist",
  "quantity",
  "format",
  "platform",
  "year",
  "artist",
  "album",
  "title",
  "creator",
  "cover_url",
  "media_grade",
  "location",
  "lent_to",
  "play_status",
  "is_favorite",
  "created_at",
  "acquired_on",
  // spending + special copies
  "price_paid",
  "cost_cents",
  "purchased_from",
  "is_special",
  "release_type",
  "variants",
  "edition_number",
];

const CATS = [{ id: "all", label: "All" }, ...CATEGORIES.map((c) => ({ id: c.id, label: c.label }))];
const PREFIX = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.prefix]));
const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
// Hairline dividers for the KPI strip: 2×2 on phones, 4 across from md.
const KPI_CELL = [
  "border-r border-b border-rule md:border-b-0",
  "pl-5 border-b border-rule md:border-b-0 md:border-r",
  "border-r border-rule md:pl-5",
  "pl-5",
];

/** Calendar-year dropdown beside the period toggle (no JS: a <details> menu of links). */
function YearPicker({ years, selected, category }) {
  const current = new Date().getFullYear();
  return (
    <details className="group relative flex flex-1 border-l border-ink sm:flex-none">
      <summary
        aria-label={selected ? `Year: ${selected}. Choose another year` : "Choose a year"}
        className={`flex h-11 flex-1 cursor-pointer list-none items-center justify-center gap-1 px-2 font-catalog text-xs font-medium whitespace-nowrap sm:px-3 md:h-8 [&::-webkit-details-marker]:hidden ${
          selected ? "bg-ink text-paper" : "text-ink hover:bg-ink/5"
        }`}
      >
        {selected || "Year"} <span aria-hidden="true">▾</span>
      </summary>
      <ul className="absolute top-full right-0 z-20 mt-1 max-h-72 w-28 overflow-y-auto border-2 border-ink bg-[#f9f7f2] shadow-[6px_6px_0_rgba(17,17,17,0.12)]">
        {years.map((y) => (
          <li key={y}>
            <Link
              href={dashHref(category, y === current ? "year" : `y${y}`)}
              aria-current={y === selected ? "true" : undefined}
              className={`block px-4 py-2.5 font-catalog text-xs hover:bg-[#ebe6da] ${y === selected ? "font-bold underline underline-offset-4" : ""}`}
            >
              {y}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

function dashHref(category, period) {
  const p = new URLSearchParams();
  if (category !== "all") p.set("c", category);
  if (period !== "all") p.set("period", period);
  const qs = p.toString();
  return `/dashboard${qs ? `?${qs}` : ""}`;
}

const shortDate = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** A dollar figure that the "Hide amounts" toggle masks as $••• (see .money in globals.css). */
function M({ children }) {
  return <span className="money">{children}</span>;
}

export default async function DashboardPage({ searchParams }) {
  await requireUser("/dashboard");
  // Same cookie the toggle writes, so a hidden dashboard renders hidden (no flash of figures).
  const hideMoney = (await cookies()).get("vault_hide_money")?.value === "1";
  const { enabled_types: chosen } = await requireSetup("/dashboard");
  const sp = await searchParams;
  const category = chosen.includes(sp?.c) ? sp.c : "all";
  const period = isPeriod(sp?.period) ? sp.period : "all";
  const now = new Date();
  const year = now.getFullYear();

  const { data: allRows, error } = await listRecords(COLUMNS);
  const years = yearsWithItems(allRows, now);
  const selectedYear = periodYear(period, now);
  // Biggest collection first, matching the catalogue tabs.
  const enabled = orderTypesByCount(chosen, allRows);
  // Only the collections this account has switched on.
  const rows = allRows.filter((r) => enabled.includes(mediaTypeOf(r)));
  const cats = [CATS[0], ...enabled.map((id) => CATS.find((c) => c.id === id)).filter(Boolean)];
  const stats = dashboardStats(rows, { category, period, now });
  const spend = spendingStats(rows, { category, period, now });
  const scopedRows = scope(rows, { category, period, now });
  const special = specialBreakdown(scopedRows);
  // Two extra to-dos on top of stats.js: unclassified "Special" flags and missing prices.
  const needsAttention = [
    ...stats.needsAttention,
    ...["special-unclassified", "no-price"].map((id) => ({
      id,
      label: TODO_FILTERS[id].label,
      n: scopedRows.filter(TODO_FILTERS[id].test).length,
    })),
  ];
  const { kpis } = stats;

  const breakdown = enabled
    .map((t) => `${CAT_LABEL[t]} ${kpis.byCategory[t]}`)
    .join(" · ");
  const wishlistTypes = [...new Set(rows.filter((r) => r.is_wishlist).map(mediaTypeOf))];
  const wishlistNote =
    kpis.wishlist === 0
      ? "Nothing yet"
      : category !== "all" || wishlistTypes.length === 1
        ? `All ${CAT_LABEL[category !== "all" ? category : wishlistTypes[0]]}`
        : wishlistTypes.map((t) => CAT_LABEL[t]).join(" · ");
  const diff = kpis.addedVsLastYear;

  const kpiTiles = [
    { label: "Items", value: kpis.items, note: category === "all" ? breakdown : `${CAT_LABEL[category]} only` },
    {
      label: `Added in ${year}`,
      value: kpis.addedThisYear,
      note: `${diff > 0 ? "+" : diff < 0 ? "−" : "±"}${Math.abs(diff)} vs ${year - 1}`,
    },
    {
      label: "Favourites",
      value: kpis.favourites,
      note: kpis.items ? `${Math.round((kpis.favourites / kpis.items) * 100)}% of collection` : "—",
    },
    { label: "Wishlist", value: kpis.wishlist, note: wishlistNote },
  ];

  // Needs attention → Manage, pre-filtered to those items.
  const firstAttention = needsAttention.findIndex((t) => t.n > 0);
  const attentionHref = (id) => `/admin/manage?${new URLSearchParams({ view: "attention", todo: id })}`;

  const maxFormat = Math.max(1, ...stats.byFormat.map((f) => f.n));
  const topFormats = stats.byFormat.slice(0, 8);
  const maxDecade = Math.max(1, ...stats.byDecade.map((d) => d.n));
  const commonDecade = stats.byDecade.length ? [...stats.byDecade].sort((a, b) => b.n - a.n)[0] : null;
  const showGames = enabled.includes("game") && (category === "all" || category === "game");
  const recentHref = `/?${new URLSearchParams({ ...(category !== "all" && category !== "music" ? { c: category } : {}), sort: "recent" })}`;
  const coverById = new Map(rows.map((r) => [r.id, r.cover_url]));

  return (
    <main id="vault-dashboard" className={`tabular-nums ${hideMoney ? "money-hidden" : ""}`}>
      {error ? (
        <div role="alert" className="mt-6 border border-signal px-4 py-3 text-sm text-signal">
          Dashboard data is temporarily unavailable: {error}
        </div>
      ) : null}

      {/* Title + filters */}
      <section className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-5 md:gap-5 md:pt-10">
        <h1 className="text-[clamp(52px,9vw,80px)] leading-[0.9] font-extrabold tracking-[-0.055em]">Dashboard</h1>
        {/* Phones: full-width period control, category filters scroll sideways. */}
        <div className="flex w-full flex-col items-stretch gap-2.5 sm:w-auto sm:items-end">
          <nav aria-label="Category" className="-mx-4 flex gap-[18px] overflow-x-auto px-4 whitespace-nowrap sm:mx-0 sm:px-0">
            {(cats.length > 2 ? cats : cats.filter((c) => c.id !== "all")).map((c) => {
              const on = c.id === category;
              return (
                <Link
                  key={c.id}
                  href={dashHref(c.id, period)}
                  aria-current={on ? "true" : undefined}
                  className={`inline-flex min-h-11 items-center md:min-h-8 ${
                    on ? "font-bold underline decoration-2 underline-offset-[6px]" : "font-medium text-muted hover:text-ink"
                  }`}
                >
                  {c.label}
                </Link>
              );
            })}
          </nav>
          {/* One bordered strip: the period links and the year menu share the same height and dividers. */}
          <div className="flex w-full max-w-full items-stretch border border-ink sm:w-auto">
          <nav aria-label="Period" className="flex min-w-0 flex-[5] overflow-x-auto sm:flex-none">
            {[
              { id: "all", label: "All time" },
              { id: "1m", label: "1 mo", title: "Last month" },
              { id: "3m", label: "3 mo", title: "Last 3 months" },
              { id: "6m", label: "6 mo", title: "Last 6 months" },
              { id: "12m", label: "1 yr", title: "Last 12 months" },
            ].map((p, i) => {
              const on = p.id === period;
              return (
                <Link
                  key={p.id}
                  href={dashHref(category, p.id)}
                  aria-current={on ? "true" : undefined}
                  aria-label={p.title}
                  title={p.title}
                  className={`inline-flex h-11 flex-1 shrink-0 items-center justify-center px-2 font-catalog text-xs font-medium whitespace-nowrap sm:flex-none sm:px-3 md:h-8 ${i > 0 ? "border-l border-ink" : ""} ${
                    on ? "bg-ink text-paper hover:text-paper" : "text-ink hover:bg-ink/5"
                  }`}
                >
                  {p.label}
                </Link>
              );
            })}
          </nav>
          <YearPicker years={years} selected={selectedYear} category={category} />
          </div>
        </div>
      </section>

      {/* KPI strip */}
      <section aria-label="Key figures" className="grid grid-cols-2 border-t-2 border-b border-t-ink border-b-rule md:grid-cols-4">
        {kpiTiles.map((k, i) => (
          <div key={k.label} className={`flex flex-col gap-1.5 py-[18px] pr-5 ${KPI_CELL[i]}`}>
            <span className="font-catalog text-xs text-muted">{k.label}</span>
            <span className="text-[clamp(40px,6vw,56px)] leading-none font-extrabold tracking-[-0.04em]">{k.value}</span>
            <span className="font-catalog text-[11px] text-muted">{k.note}</span>
          </div>
        ))}
      </section>

      {/* Spending */}
      <section aria-labelledby="spending-heading" className="mt-10 border-t-2 border-ink pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="spending-heading" className="text-[28px] font-extrabold tracking-[-0.03em]">
            Spending
          </h2>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 font-catalog text-xs text-muted">
            <HideMoneyToggle initialHidden={hideMoney} />
            <span>
            Prices recorded for {spend.pricedCount} of {spend.pricedCount + spend.unpricedCount} items
            {spend.unpricedCount ? (
              <>
                {" · "}
                <Link href="/admin/manage?view=attention&todo=no-price" className="underline underline-offset-4">
                  add missing
                </Link>
              </>
            ) : null}
            </span>
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 border-t border-b border-rule md:grid-cols-4">
          {[
            { label: period === "all" ? "Total spent" : selectedYear ? `Spent in ${selectedYear}` : "Spent in period", value: <M>{money(spend.total, { cents: false })}</M> },
            { label: `Spent in ${year}`, value: <M>{money(spend.spentThisYear, { cents: false })}</M> },
            { label: "Average per item", value: spend.average == null ? "—" : <M>{money(spend.average)}</M> },
            { label: "On special copies", value: <M>{money(spend.special, { cents: false })}</M> },
          ].map((k, i) => (
            <div key={k.label} className={`flex flex-col gap-1.5 py-4 pr-5 ${KPI_CELL[i]}`}>
              <span className="font-catalog text-xs text-muted">{k.label}</span>
              <span className="text-[clamp(28px,4vw,40px)] leading-none font-extrabold tracking-[-0.04em]">{k.value}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-8 pt-7 md:gap-10 md:pt-9 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <MonthChart months={spend.perMonth.map((m) => ({ ...m, n: m.amount }))} title="Spent per month" kind="money" />
          </div>

          <div className="flex flex-col gap-3.5">
            <PanelTitle>Where the money went</PanelTitle>
            {spend.byFormat.length === 0 ? (
              <Empty />
            ) : (
              <MoneyBars rows={category === "all" ? spend.byCategory : spend.byFormat} caption="Spending by type or format" />
            )}
            {category === "all" && spend.byFormat.length ? (
              <span className="border-t border-rule pt-2 font-catalog text-[11px] text-muted">
                {spend.byFormat.slice(0, 3).map((f, i) => (
                  <span key={f.label}>
                    {i ? " · " : ""}
                    {f.label} <M>{money(f.amount, { cents: false })}</M>
                  </span>
                ))}
              </span>
            ) : null}
          </div>

          <div className="flex flex-col gap-1">
            <PanelTitle className="mb-1">Most expensive</PanelTitle>
            {spend.mostExpensive.length === 0 ? (
              <Empty />
            ) : (
              <ol>
                {spend.mostExpensive.map((r, i) => (
                  <li key={r.id}>
                    <Link href={`/item/${r.id}`} className="flex justify-between gap-3 border-b border-rule py-[9px]">
                      <span className="flex min-w-0 gap-3">
                        <span className="w-4 shrink-0 font-catalog text-xs text-muted">{i + 1}</span>
                        <span className="truncate font-semibold">{r.title}</span>
                      </span>
                      <span className="font-catalog text-xs"><M>{money(r.amount)}</M></span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <PanelTitle className="mb-1">Where you buy</PanelTitle>
            {spend.byStore.length === 0 ? (
              <p className="py-4 text-sm text-muted">Add “Purchased from” when you add or edit items to see your top shops.</p>
            ) : (
              <ol>
                {spend.byStore.map((st, i) => (
                  <li key={st.label} className="flex justify-between gap-3 border-b border-rule py-[9px]">
                    <span className="flex min-w-0 gap-3">
                      <span className="w-4 shrink-0 font-catalog text-xs text-muted">{i + 1}</span>
                      <span className="truncate font-semibold">{st.label}</span>
                    </span>
                    <span className="font-catalog text-xs"><M>{money(st.amount, { cents: false })}</M></span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Special copies */}
          <div className="flex flex-col gap-1">
            <div className="mb-1 flex items-baseline justify-between border-b border-ink pb-2">
              <h2 className="text-xl font-bold tracking-[-0.02em]">Special copies</h2>
              <Link href="/admin/manage?view=special" className="inline-flex min-h-11 items-center text-[13px] underline underline-offset-4 md:min-h-0">
                All {special.total}
              </Link>
            </div>
            {special.total === 0 ? (
              <p className="py-4 text-sm text-muted">Mark signed, limited, steelbook or bootleg copies when you add or edit items.</p>
            ) : (
              <ul>
                {special.top.slice(0, 5).map((v) => (
                  <li key={v.id} className="flex justify-between gap-3 border-b border-rule py-[9px]">
                    <span className="font-semibold">{v.label}</span>
                    <span className="font-catalog text-xs">{v.n}</span>
                  </li>
                ))}
                {special.unofficial ? (
                  <li className="flex justify-between gap-3 border-b border-rule py-[9px]">
                    <span className="font-semibold text-signal">Unofficial / bootleg</span>
                    <span className="font-catalog text-xs text-signal">{special.unofficial}</span>
                  </li>
                ) : null}
                {special.unclassified ? (
                  <li>
                    <Link
                      href="/admin/manage?view=attention&todo=special-unclassified"
                      className="flex justify-between gap-3 border-b border-rule py-[9px] text-muted"
                    >
                      <span>Not classified yet</span>
                      <span className="font-catalog text-xs">{special.unclassified} →</span>
                    </Link>
                  </li>
                ) : null}
              </ul>
            )}
          </div>
        </div>
      </section>

      <h2 className="mt-14 border-t-2 border-ink pt-4 text-[28px] font-extrabold tracking-[-0.03em]">Collection</h2>
      <section className="grid grid-cols-1 gap-8 pt-6 md:gap-10 lg:grid-cols-3">
        {/* Added per month (2/3) */}
        <div className="lg:col-span-2">
          <MonthChart months={stats.perMonth} />
        </div>

        {/* By format (1/3) */}
        <div className="flex flex-col gap-3.5">
          <PanelTitle>By format</PanelTitle>
          {topFormats.length === 0 ? (
            <Empty />
          ) : (
            <>
              <ul aria-hidden="true" className="flex flex-col gap-3.5">
                {topFormats.map((f) => (
                  <li key={f.label} className="grid grid-cols-[76px_1fr_28px] items-center gap-2.5">
                    <span className="truncate text-sm font-medium">{f.label}</span>
                    <span className="h-2.5">
                      <span
                        className="block h-2.5 rounded-r-[3px] bg-ink"
                        style={{ width: `${Math.max(2, Math.round((f.n / maxFormat) * 100))}%` }}
                      />
                    </span>
                    <span className="text-right font-catalog text-xs">{f.n}</span>
                  </li>
                ))}
              </ul>
              <SrTable caption="Items by format" head={["Format", "Items"]} rows={stats.byFormat.map((f) => [f.label, f.n])} />
            </>
          )}
          {category === "all" ? (
            <span className="border-t border-rule pt-2 font-catalog text-[11px] text-muted">{breakdown}</span>
          ) : null}
        </div>

        {/* By release decade (2/3) */}
        <div className="flex flex-col gap-3.5 lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink pb-2">
            <h2 className="text-xl font-bold tracking-[-0.02em]">By release decade</h2>
            {commonDecade ? <span className="font-catalog text-xs text-muted">Most common: {commonDecade.decade}s</span> : null}
          </div>
          {stats.byDecade.length === 0 ? (
            <Empty />
          ) : (
            <>
              <div aria-hidden="true" className="flex h-[170px] items-end">
                {stats.byDecade.map((d) => (
                  <div key={d.decade} className="flex h-[170px] flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="font-catalog text-[11px]">{d.n}</span>
                    <div
                      className="w-3/5 rounded-t-[3px] bg-ink"
                      style={{ height: d.n === 0 ? 2 : Math.round((d.n / maxDecade) * 130) }}
                    />
                    <span className="font-catalog text-[10px] text-muted">{d.label}</span>
                  </div>
                ))}
              </div>
              <SrTable
                caption="Items by release decade"
                head={["Decade", "Items"]}
                rows={stats.byDecade.map((d) => [`${d.decade}s`, d.n])}
              />
            </>
          )}
        </div>

        {/* Most collected (1/3) */}
        <div className="flex flex-col gap-1">
          <PanelTitle className="mb-1">Most collected</PanelTitle>
          {stats.topCreators.length === 0 ? (
            <Empty />
          ) : (
            <ol>
              {stats.topCreators.map((c, i) => (
                <li key={c.label} className="flex justify-between gap-3 border-b border-rule py-[9px]">
                  <span className="flex min-w-0 gap-3">
                    <span className="w-4 shrink-0 font-catalog text-xs text-muted">{i + 1}</span>
                    <span className="truncate font-semibold">{c.label}</span>
                  </span>
                  <span className="font-catalog text-xs">{c.n}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Needs attention */}
        <div className="flex flex-col gap-1">
          <PanelTitle className="mb-1">Needs attention</PanelTitle>
          <ul>
            {needsAttention.map((t, i) => (
              <li key={t.id}>
                {t.n > 0 ? (
                  <Link href={attentionHref(t.id)} className="flex min-h-11 items-center justify-between gap-3 border-b border-rule py-2.5">
                    <span className="font-medium">{t.label}</span>
                    <span className={`font-catalog text-xs ${i === firstAttention ? "text-signal" : ""}`}>{t.n} →</span>
                  </Link>
                ) : (
                  <span className="flex min-h-11 items-center justify-between gap-3 border-b border-rule py-2.5 text-muted">
                    <span className="font-medium">{t.label}</span>
                    <span className="font-catalog text-xs">0</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Games */}
        {showGames ? (
          <div className="flex flex-col gap-1">
            <PanelTitle className="mb-1">Games</PanelTitle>
            <dl className="grid grid-cols-3 gap-2 pt-1.5">
              {[
                ["Unplayed", stats.games.unplayed, ""],
                ["Playing", stats.games.playing, "text-signal"],
                ["Finished", stats.games.finished, ""],
              ].map(([label, n, cls]) => (
                <div key={label} className="flex flex-col-reverse gap-0.5">
                  <dt className="font-catalog text-[11px] text-muted">{label}</dt>
                  <dd className={`text-[40px] leading-none font-extrabold tracking-[-0.04em] ${cls}`}>{n}</dd>
                </div>
              ))}
            </dl>
            <span className="pt-3.5 font-catalog text-[11px] text-muted">
              {stats.games.clearedPct == null ? "No games yet" : `Backlog cleared: ${stats.games.clearedPct}%`}
            </span>
          </div>
        ) : null}

        {/* Recently added */}
        <div className="flex flex-col gap-1">
          <div className="mb-1 flex items-baseline justify-between border-b border-ink pb-2">
            <h2 className="text-xl font-bold tracking-[-0.02em]">Recently added</h2>
            <Link href={recentHref} className="inline-flex min-h-11 items-center text-[13px] underline underline-offset-4 md:min-h-0">
              All
            </Link>
          </div>
          {stats.recent.length === 0 ? (
            <Empty />
          ) : (
            <ul>
              {stats.recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/item/${r.id}`} className="flex items-center gap-3 border-b border-rule py-[7px]">
                    <Thumb src={coverById.get(r.id)} type={r.type} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-semibold">{r.title}</span>
                      <span className="font-catalog text-[11px] text-muted">
                        {[PREFIX[r.type], r.format, shortDate(r.added)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <p className="mt-14 flex flex-wrap gap-x-6 gap-y-2 font-catalog text-[11px] text-muted">
        <a href="/api/export?format=csv&scope=all" className="underline underline-offset-4">
          Download all data
        </a>
        <span>
          <Link href="/dashboard/classic" className="underline underline-offset-4">
            Classic dashboard
          </Link>{" "}
          (artist charts, spend and Spotify listening)
        </span>
      </p>
    </main>
  );
}

function MoneyBars({ rows, caption }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <>
      <ul aria-hidden="true" className="flex flex-col gap-3.5">
        {rows.map((f) => (
          <li key={f.label} className="grid grid-cols-[76px_1fr_64px] items-center gap-2.5">
            <span className="truncate text-sm font-medium">{f.label}</span>
            <span className="h-2.5">
              <span className="block h-2.5 rounded-r-[3px] bg-ink" style={{ width: `${Math.max(2, Math.round((f.amount / max) * 100))}%` }} />
            </span>
            <span className="text-right font-catalog text-xs"><M>{money(f.amount, { cents: false })}</M></span>
          </li>
        ))}
      </ul>
      <SrTable caption={caption} head={["Group", "Spent"]} rows={rows.map((f) => [f.label, money(f.amount)])} />
    </>
  );
}

function PanelTitle({ children, className = "" }) {
  return (
    <div className={`border-b border-ink pb-2 ${className}`}>
      <h2 className="text-xl font-bold tracking-[-0.02em]">{children}</h2>
    </div>
  );
}

function Empty() {
  return <p className="py-4 text-sm text-muted">Nothing to show for this selection.</p>;
}

function SrTable({ caption, head, rows }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([a, b]) => (
          <tr key={a}>
            <th scope="row">{a}</th>
            <td>{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const THUMB_H = { music: 28, video: 42, game: 36, print: 42 };

function Thumb({ src, type }) {
  const url = normalizeCoverUrl(src);
  return (
    <span className="relative block w-7 shrink-0 overflow-hidden bg-[#3a3a32]" style={{ height: THUMB_H[type] || 28 }}>
      {url ? <Image src={url} alt="" fill sizes="28px" className="object-cover" /> : null}
    </span>
  );
}
