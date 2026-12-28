"use client";
import { useState } from "react";

const H = 180; // plot height in px

const fmtMoney = (n, cents = false) =>
  Number(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: cents ? 2 : 0, minimumFractionDigits: cents ? 2 : 0 });

/**
 * 12 ink columns, current month in signal red, hover readout in the header.
 * kind="count" ("Added per month") or kind="money" ("Spent per month"; months carry `n` = amount).
 */
export default function MonthChart({ months, title = "Added per month", kind = "count" }) {
  const [hover, setHover] = useState(null);
  const isMoney = kind === "money";
  const fmt = (n) => (isMoney ? fmtMoney(n, false) : String(n));
  const max = Math.max(1, ...months.map((m) => m.n));
  const total = months.reduce((s, m) => s + m.n, 0);
  const first = months[0];
  const last = months[months.length - 1];
  const mid = max / 2;
  // Dollar figures carry .money so the dashboard's "Hide amounts" toggle can mask them.
  const $ = (text) => <span className="money">{text}</span>;
  const grid = [
    { v: isMoney ? $(fmtMoney(max)) : max, dashed: false },
    { v: isMoney ? $(fmtMoney(mid)) : Number.isInteger(mid) ? mid : null, dashed: true },
    { v: isMoney ? "$0" : 0, dashed: false },
  ];
  const readout =
    hover === null ? (
      <>
        {first.label} {first.year} – {last.label} {last.year} ·{" "}
        {isMoney ? $(fmtMoney(total, true)) : `${total} item${total === 1 ? "" : "s"}`}
      </>
    ) : (
      <>
        {months[hover].label} {months[hover].year} ·{" "}
        {isMoney ? <>{$(fmtMoney(months[hover].n, true))} spent</> : `${months[hover].n} added`}
      </>
    );

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink pb-2">
        <h2 className="text-xl font-bold tracking-[-0.02em]">{title}</h2>
        <span className="font-catalog text-xs text-muted" aria-live="polite">
          {readout}
        </span>
      </div>

      <div className={`relative h-[220px] ${isMoney ? "pl-12" : "pl-7"}`} aria-hidden="true">
        <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[180px] flex-col justify-between">
          {grid.map((g, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className={`${isMoney ? "w-10" : "w-5"} text-right font-catalog text-[10px] text-muted`}>{g.v ?? ""}</span>
              <span className={`flex-1 border-t border-rule ${g.dashed ? "border-dashed" : ""}`} />
            </div>
          ))}
        </div>
        <div className="relative flex h-full">
          {months.map((m, i) => {
            const on = hover === i;
            const h = m.n === 0 ? 2 : Math.round((m.n / max) * H);
            return (
              // Full-column hover target, not just the bar.
              <div
                key={m.key}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                className="relative flex h-[220px] flex-1 flex-col items-center justify-end pb-10"
              >
                <div
                  className="w-3/5 rounded-t-[3px]"
                  style={{ height: h, background: m.current ? "var(--signal)" : on ? "#3a3731" : "var(--ink)" }}
                />
                <span
                  className={`absolute bottom-[18px] font-catalog text-[10px] ${on || m.current ? "text-ink" : "text-muted"}`}
                >
                  {/* Phones: single-letter months so 12 labels fit. */}
                  <span className="md:hidden">{m.label.charAt(0)}</span>
                  <span className="hidden md:inline">{m.label}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <table className="sr-only">
        <caption>{title}, last 12 months</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">{isMoney ? "Spent" : "Added"}</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.key}>
              <th scope="row">
                {m.label} {m.year}
              </th>
              <td>{fmt(m.n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
