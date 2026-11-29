"use client";
import { useState } from "react";

const H = 180; // plot height in px

/** "Added per month": 12 ink columns, current month in signal red, hover readout in the header. */
export default function MonthChart({ months }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...months.map((m) => m.n));
  const total = months.reduce((s, m) => s + m.n, 0);
  const first = months[0];
  const last = months[months.length - 1];
  const mid = max / 2;
  const grid = [
    { v: max, dashed: false },
    { v: Number.isInteger(mid) ? mid : null, dashed: true },
    { v: 0, dashed: false },
  ];
  const readout =
    hover === null
      ? `${first.label} ${first.year} – ${last.label} ${last.year} · ${total} item${total === 1 ? "" : "s"}`
      : `${months[hover].label} ${months[hover].year} · ${months[hover].n} added`;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink pb-2">
        <h2 className="text-xl font-bold tracking-[-0.02em]">Added per month</h2>
        <span className="font-catalog text-xs text-muted" aria-live="polite">
          {readout}
        </span>
      </div>

      <div className="relative h-[220px] pl-7" aria-hidden="true">
        <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[180px] flex-col justify-between">
          {grid.map((g, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-5 text-right font-catalog text-[10px] text-muted">{g.v ?? ""}</span>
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
                  {m.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <table className="sr-only">
        <caption>Items added per month, last 12 months</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Added</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.key}>
              <th scope="row">
                {m.label} {m.year}
              </th>
              <td>{m.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
