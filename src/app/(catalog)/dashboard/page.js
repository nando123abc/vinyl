import Link from "next/link";
import Image from "next/image";
import MonthChart from "@/components/vault/dashboard/MonthChart";
import { requireUser } from "@/lib/auth";
import { listRecords } from "@/lib/records";
import { dashboardStats, scope } from "@/lib/stats";
import { TODO_FILTERS } from "@/lib/catalog";
import { CATEGORIES, mediaTypeOf } from "@/lib/media";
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
];

const CATS = [{ id: "all", label: "All" }, ...CATEGORIES.map((c) => ({ id: c.id, label: c.label }))];
const PREFIX = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.prefix]));
const CAT_LABEL = { music: "Music", video: "Video", game: "Games" };
// Hairline dividers for the KPI strip: 2×2 on phones, 4 across from md.
const KPI_CELL = [
  "border-r border-b border-rule md:border-b-0",
  "pl-5 border-b border-rule md:border-b-0 md:border-r",
  "border-r border-rule md:pl-5",
  "pl-5",
];

function dashHref(category, period) {
  const p = new URLSearchParams();
  if (category !== "all") p.set("c", category);
  if (period !== "all") p.set("period", period);
  const qs = p.toString();
  return `/dashboard${qs ? `?${qs}` : ""}`;
}

const shortDate = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export default async function DashboardPage({ searchParams }) {
  await requireUser("/dashboard");
  const sp = await searchParams;
  const category = ["music", "video", "game"].includes(sp?.c) ? sp.c : "all";
  const period = ["year", "12m"].includes(sp?.period) ? sp.period : "all";
  const now = new Date();
  const year = now.getFullYear();

  const { data: rows, error } = await listRecords(COLUMNS);
  const stats = dashboardStats(rows, { category, period, now });
  const scoped = scope(rows, { category, period, now });
  const { kpis } = stats;

  const breakdown = ["music", "video", "game"]
    .map((t) => `${CAT_LABEL[t]} ${kpis.byCategory[t]}`)
    .join(" · ");
  const wishlistTypes = [...new Set(rows.filter((r) => r.is_wishlist).map(mediaTypeOf))];
  const wishlistNote =
    kpis.wishlist === 0
      ? "Nothing yet"
      : category !== "all" || wishlistTypes.length === 1
        ? `All ${CAT_LABEL[category !== "all" ? category : wishlistTypes[0]].toLowerCase()}`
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

  // Needs attention → catalogue pre-filtered with ?todo=. The catalogue shows one category at
  // a time, so link to this category, or (for "All") the first category that has matches.
  const firstAttention = stats.needsAttention.findIndex((t) => t.n > 0);
  const attentionHref = (id) => {
    const test = TODO_FILTERS[id].test;
    const c =
      category !== "all" ? category : ["music", "video", "game"].find((t) => scoped.some((r) => mediaTypeOf(r) === t && test(r))) || "music";
    return `/?${new URLSearchParams({ ...(c !== "music" ? { c } : {}), todo: id }).toString()}`;
  };

  const maxFormat = Math.max(1, ...stats.byFormat.map((f) => f.n));
  const topFormats = stats.byFormat.slice(0, 8);
  const maxDecade = Math.max(1, ...stats.byDecade.map((d) => d.n));
  const commonDecade = stats.byDecade.length ? [...stats.byDecade].sort((a, b) => b.n - a.n)[0] : null;
  const showGames = category === "all" || category === "game";
  const recentHref = `/?${new URLSearchParams({ ...(category !== "all" && category !== "music" ? { c: category } : {}), sort: "recent" })}`;
  const coverById = new Map(rows.map((r) => [r.id, r.cover_url]));

  return (
    <main className="tabular-nums">
      {error ? (
        <div role="alert" className="mt-6 border border-signal px-4 py-3 text-sm text-signal">
          Dashboard data is temporarily unavailable: {error}
        </div>
      ) : null}

      {/* Title + filters */}
      <section className="flex flex-wrap items-end justify-between gap-5 pt-8 pb-5 md:pt-10">
        <h1 className="text-[clamp(52px,9vw,80px)] leading-[0.9] font-extrabold tracking-[-0.055em]">Dashboard</h1>
        <div className="flex flex-col items-start gap-2.5 sm:items-end">
          <nav aria-label="Category" className="flex gap-[18px]">
            {CATS.map((c) => {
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
          <nav aria-label="Period" className="flex border border-ink">
            {[
              { id: "all", label: "All time" },
              { id: "year", label: String(year) },
              { id: "12m", label: "12 months" },
            ].map((p) => {
              const on = p.id === period;
              return (
                <Link
                  key={p.id}
                  href={dashHref(category, p.id)}
                  aria-current={on ? "true" : undefined}
                  className={`inline-flex h-11 items-center px-3 font-catalog text-xs font-medium md:h-8 ${
                    on ? "bg-ink text-paper hover:text-paper" : "text-ink hover:bg-ink/5"
                  }`}
                >
                  {p.label}
                </Link>
              );
            })}
          </nav>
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

      <section className="grid grid-cols-1 gap-10 pt-9 lg:grid-cols-3">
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
            {stats.needsAttention.map((t, i) => (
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

      <p className="mt-14 font-catalog text-[11px] text-muted">
        <Link href="/dashboard/classic" className="underline underline-offset-4">
          Classic dashboard
        </Link>{" "}
        (artist charts, spend and Spotify listening)
      </p>
    </main>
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

const THUMB_H = { music: 28, video: 42, game: 36 };

function Thumb({ src, type }) {
  const url = normalizeCoverUrl(src);
  return (
    <span className="relative block w-7 shrink-0 overflow-hidden bg-[#3a3a32]" style={{ height: THUMB_H[type] || 28 }}>
      {url ? <Image src={url} alt="" fill sizes="28px" className="object-cover" /> : null}
    </span>
  );
}
