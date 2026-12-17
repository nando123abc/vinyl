import Link from "next/link";
import MediaCard, { itemHref } from "./MediaCard";
import { letterAnchorId } from "./AlphaBar";
import { cardMeta, displayCreator, displayTitle, indexLetter } from "@/lib/media";

const GRID_CLASS = {
  music: "grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:gap-x-7 md:gap-y-10 lg:grid-cols-4",
  video: "grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-5",
  print: "grid-cols-2 items-end gap-x-3 gap-y-6 sm:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-5",
  game: "grid-cols-2 items-end gap-x-3 gap-y-6 sm:grid-cols-3 md:gap-x-7 md:gap-y-10 lg:grid-cols-5",
};

const CREATOR_HEADING = { music: "Artist", video: "Director / Series", game: "Studio / Publisher", print: "Author" };

/** First item for each letter gets an anchor id so the A–Z bar can jump to it. */
function letterAnchors(items, enabled, byTitle) {
  const anchors = new Map();
  if (!enabled) return anchors;
  const seen = new Set();
  for (const r of items) {
    const l = indexLetter(r, byTitle);
    if (seen.has(l)) continue;
    seen.add(l);
    anchors.set(r.id, l);
  }
  return anchors;
}

export default function MediaGrid({ category, items, catNumbers, view, anchorLetters, byTitle = false }) {
  const anchors = letterAnchors(items, anchorLetters, byTitle);
  const anchorFor = (r) => (anchors.has(r.id) ? letterAnchorId(anchors.get(r.id)) : undefined);

  if (view === "index") {
    return (
      <div className={`pt-6 ${anchorLetters ? "max-md:pr-4" : ""}`}>
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Catalogue index</caption>
          <thead className="font-catalog text-[11px] text-muted">
            <tr className="border-b border-ink">
              <th scope="col" className="py-2 pr-4 font-normal">No.</th>
              <th scope="col" className="py-2 pr-4 font-normal">Title</th>
              <th scope="col" className="hidden py-2 pr-4 font-normal sm:table-cell">{CREATOR_HEADING[category]}</th>
              <th scope="col" className="py-2 text-right font-normal">Details</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id} id={anchorFor(r)} className="scroll-mt-6 border-b border-rule align-baseline">
                <td className="py-3 pr-4 font-catalog text-[11px] whitespace-nowrap text-muted">{catNumbers.get(r.id)}</td>
                <td className="py-3 pr-4">
                  <Link href={itemHref(r)} className="font-bold tracking-[-0.015em]">
                    {displayTitle(r)}
                  </Link>
                  <span className="block text-sm text-[#4a463f] sm:hidden">{displayCreator(r)}</span>
                </td>
                <td className="hidden py-3 pr-4 text-[#4a463f] sm:table-cell">{displayCreator(r)}</td>
                <td className="py-3 text-right font-catalog text-[11px] whitespace-nowrap text-muted">
                  {category === "music" ? cardMeta(r) : [r.year, cardMeta(r)].filter(Boolean).join(" · ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    // With the A–Z rail on phones, leave room on the right so it doesn't cover the covers.
    <section aria-label="Catalogue" className={`grid pt-[18px] md:pt-8 ${anchorLetters ? "max-md:pr-4" : ""} ${GRID_CLASS[category]}`}>
      {items.map((r, i) => (
        <MediaCard key={r.id} item={r} eager={i < 5} anchorId={anchorFor(r)} />
      ))}
    </section>
  );
}
