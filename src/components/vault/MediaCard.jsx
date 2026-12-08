import Link from "next/link";
import CoverArt from "./CoverArt";
import { cardMeta, cardSubtitle, displayTitle, mediaTypeOf } from "@/lib/media";
import { playStatusOf } from "@/lib/catalog";
import { copyTags } from "@/lib/copy";

const STATUS_STYLE = {
  finished: { label: "Finished", className: "border-ink text-ink" },
  playing: { label: "Playing", className: "border-signal text-signal" },
  unplayed: { label: "Unplayed", className: "border-rule text-muted" },
};

const SIZES = {
  music: "(min-width: 1024px) 270px, (min-width: 640px) 33vw, 50vw",
  other: "(min-width: 1024px) 210px, (min-width: 640px) 33vw, 50vw",
};

export const itemHref = (r) => `/item/${r.id}`;

export default function MediaCard({ item, catNo, eager = false, anchorId }) {
  const type = mediaTypeOf(item);
  const title = displayTitle(item);
  const href = itemHref(item);

  return (
    <article id={anchorId} className="flex scroll-mt-6 flex-col gap-2 md:gap-3">
      {/* The title is the accessible link; the cover is a duplicate mouse target. */}
      <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
        <CoverArt item={item} sizes={type === "music" ? SIZES.music : SIZES.other} eager={eager} />
      </Link>

      <div className="flex justify-between gap-1.5 border-t border-rule pt-1.5 font-catalog text-[10px] text-muted md:gap-3 md:pt-2 md:text-[11px]">
        <span className="shrink-0">{catNo}</span>
        <span className={`truncate ${type === "video" && /\b4K UHD\b/.test(item.format || "") ? "text-signal" : ""}`}>
          {cardMeta(item)}
        </span>
      </div>

      <div className="-mt-1 flex flex-col gap-0.5">
        <h3 className={`text-[14px] font-bold tracking-[-0.015em] leading-[1.2] ${type === "music" ? "md:text-[17px]" : "md:text-base"}`}>
          <Link href={href}>{title}</Link>
        </h3>
        <p className={`text-xs text-[#4a463f] ${type === "music" ? "md:text-[15px]" : "md:text-sm"}`}>{cardSubtitle(item)}</p>
        <CopyTags item={item} />
        {type === "game" ? <StatusChip status={playStatusOf(item)} /> : null}
      </div>
    </article>
  );
}

/** Mono special-copy tags, e.g. "SIGNED · LTD 142/500" (unofficial / repro in red). */
export function CopyTags({ item, className = "mt-1" }) {
  const tags = copyTags(item);
  if (!tags.length) return null;
  return (
    <p className={`font-catalog text-[11px] tracking-wide ${className}`}>
      {tags.map((t, i) => (
        <span key={t.text} className={t.warn ? "text-signal" : "text-ink"}>
          {i > 0 ? <span className="text-muted"> · </span> : null}
          {t.text}
        </span>
      ))}
    </p>
  );
}

export function StatusChip({ status, className = "mt-1.5" }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.unplayed;
  return (
    <span className={`${className} self-start border px-1.5 py-0.5 font-catalog text-[11px] ${s.className}`}>
      {s.label}
    </span>
  );
}
