"use client";
import { useRef } from "react";
import { CATEGORIES } from "@/lib/media";

export default function CategoryTabs({ category, counts, stats, onSelect, panelId, enabledTypes = ["music", "video", "game", "print"] }) {
  const tabRefs = useRef({});
  // In the order given (biggest collection first), not the default order.
  const cats = enabledTypes.map((id) => CATEGORIES.find((c) => c.id === id)).filter(Boolean);

  // WAI-ARIA tabs: arrow keys move between tabs, Home/End jump to the ends.
  const onKeyDown = (e) => {
    const ids = cats.map((c) => c.id);
    const i = ids.indexOf(category);
    let next = null;
    if (e.key === "ArrowRight") next = ids[(i + 1) % ids.length];
    else if (e.key === "ArrowLeft") next = ids[(i - 1 + ids.length) % ids.length];
    else if (e.key === "Home") next = ids[0];
    else if (e.key === "End") next = ids[ids.length - 1];
    if (!next) return;
    e.preventDefault();
    onSelect(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <section className="flex flex-wrap items-end justify-between gap-6 pt-8 pb-6 md:pt-10 md:pb-7">
      <div
        role="tablist"
        aria-label="Media category"
        className="-mx-4 flex max-w-[calc(100%+2rem)] items-baseline gap-4 overflow-x-auto px-4 pt-2 md:mx-0 md:max-w-full md:gap-8 md:overflow-visible md:px-0"
        onKeyDown={onKeyDown}
      >
        {cats.map(({ id, label }) => {
          const selected = id === category;
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              id={`catalog-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={selected ? panelId : undefined}
              tabIndex={selected ? 0 : -1}
              className="liner-tab"
              onClick={() => onSelect(id)}
            >
              {label}
              <sup className="relative top-2 ml-1 align-top font-catalog text-xs font-medium tracking-normal">
                {counts[id] ?? 0}
              </sup>
            </button>
          );
        })}
      </div>

      <dl className="grid grid-cols-3 gap-6 font-catalog text-xs text-muted md:gap-8">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse gap-1">
            <dd className="font-liner text-[28px] leading-none font-bold text-ink">{s.value}</dd>
            <dt>{s.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
